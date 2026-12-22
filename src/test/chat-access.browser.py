"""Regression check against disposable fixtures only.
Run after creating a temporary outsider session with lovable auth-session.
Set CHAT_TEST_BOOKING_ID, CHAT_TEST_CUSTOMER_ID, CHAT_TEST_PROVIDER_ID and
CHAT_TEST_CUSTOMER_STATE (a storage-state file outside the repository).
"""
import asyncio
import os
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

BOOKING = os.environ['CHAT_TEST_BOOKING_ID']
CUSTOMER = os.environ['CHAT_TEST_CUSTOMER_ID']
PROVIDER = os.environ['CHAT_TEST_PROVIDER_ID']

async def request(page, source, method, path, body=None):
    return await page.evaluate('''async x => {
      const r = await fetch(x.base+'/rest/v1/'+x.path, {
        method: x.method,
        headers: {apikey:x.key, Authorization:x.auth,
          'Content-Type':'application/json', Prefer:'return=representation'},
        ...(x.body === null ? {} : {body:JSON.stringify(x.body)})
      });
      let data; try {data = await r.json()} catch {data = null}
      return {status:r.status, count:Array.isArray(data) ? data.length : null};
    }''', {'base':source.url.split('/rest/v1/')[0], 'key':source.headers['apikey'],
           'auth':source.headers.get('authorization',''), 'method':method,
           'path':path, 'body':body})

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        outsider = await signed_in_context(browser, viewport={'width':1280,'height':1800})
        page = await outsider.new_page()
        requests = []
        page.on('request', lambda r: requests.append(r) if '/rest/v1/bookings?' in r.url else None)
        try:
            await page.goto('http://localhost:8080/messages/'+BOOKING)
            await expect(page.get_by_role('heading', name='Conversation unavailable', exact=True)).to_be_visible()
            source = requests[-1]
            result = await request(page, source, 'GET', 'booking_messages?booking_id=eq.'+BOOKING+'&select=id')
            assert result == {'status':200, 'count':0}, result
            result = await request(page, source, 'POST', 'booking_messages', {'booking_id':BOOKING,'body':'Unauthorized'})
            assert result['status'] >= 400, result
            result = await request(page, source, 'POST', 'rpc/get_chat_threads', {'p_limit':30,'p_offset':0})
            assert result == {'status':200, 'count':0}, result
            print('PASS: outsiders cannot view, send or discover chat')
            customer = await browser.new_context(viewport={'width':1280,'height':1800}, storage_state=os.environ['CHAT_TEST_CUSTOMER_STATE'])
            page = await customer.new_page()
            requests = []
            page.on('request', lambda r: requests.append(r) if '/rest/v1/bookings?' in r.url else None)
            await page.goto('http://localhost:8080/messages/'+BOOKING)
            await expect(page.get_by_label('Your message', exact=True)).to_be_visible()
            source = requests[-1]
            for body in ['   ', 'x'*2001]:
                result = await request(page, source, 'POST', 'booking_messages', {'booking_id':BOOKING,'body':body})
                assert result['status'] >= 400, result
            result = await request(page, source, 'POST', 'booking_messages', {'booking_id':BOOKING,'body':'Spoofed','sender_id':PROVIDER})
            assert result['status'] >= 400, result
            result = await request(page, source, 'PATCH', 'booking_messages?booking_id=eq.'+BOOKING, {'body':'Edited'})
            assert result['status'] >= 400, result
            result = await request(page, source, 'DELETE', 'booking_messages?booking_id=eq.'+BOOKING)
            assert result['status'] >= 400, result
            result = await request(page, source, 'PATCH', 'booking_messages?booking_id=eq.'+BOOKING+'&sender_id=eq.'+CUSTOMER, {'read_at':'2026-12-22T05:50:00Z'})
            assert result == {'status':200, 'count':0}, result
            print('PASS: text validation, sender identity, immutable messages and recipient-only receipts')
        except:
            print(await page.locator('body').aria_snapshot())
            raise
        finally:
            await browser.close()

asyncio.run(main())
