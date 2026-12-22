"""Browser regression against disposable fixtures only.
Requires two initially unreviewed completed bookings named Deep cleaning QA and
Spa treatment QA, plus one requested booking owned by the customer. Set
REVIEW_TEST_CLEANING_BOOKING, REVIEW_TEST_SPA_BOOKING, REVIEW_TEST_PENDING_BOOKING,
REVIEW_TEST_PROVIDER, REVIEW_TEST_SLUG, REVIEW_TEST_CUSTOMER_SESSION and
REVIEW_TEST_OWNER_SESSION. Session paths must be outside the repository.
Creates two reviews on the supplied test bookings; remove the fixtures afterwards.
"""
import asyncio, shutil, os
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

ROOT=Path(os.environ.get('REVIEW_TEST_OUTPUT', '/tmp/browser/review-regression'))
ROOT.mkdir(parents=True, exist_ok=True)
CUSTOMER_SESSION=Path(os.environ['REVIEW_TEST_CUSTOMER_SESSION'])
OWNER_SESSION=Path(os.environ['REVIEW_TEST_OWNER_SESSION'])
B=os.environ['REVIEW_TEST_CLEANING_BOOKING']
SPA=os.environ['REVIEW_TEST_SPA_BOOKING']
PENDING=os.environ['REVIEW_TEST_PENDING_BOOKING']
PROVIDER=os.environ['REVIEW_TEST_PROVIDER']
SLUG=os.environ['REVIEW_TEST_SLUG']
async def req(page, source, method, path, body=None, anon=False):
    return await page.evaluate('''async x => {
      const r=await fetch(x.base+'/rest/v1/'+x.path,{method:x.method,headers:{apikey:x.key,...(x.anon?{}:{Authorization:x.auth}),'Content-Type':'application/json',Prefer:'return=representation'},...(x.body===null?{}:{body:JSON.stringify(x.body)})});
      let data;try{data=await r.json()}catch{data=null}return {status:r.status,data};
    }''',{'base':source.url.split('/rest/v1/')[0],'key':source.headers['apikey'],'auth':source.headers.get('authorization',''),'method':method,'path':path,'body':body,'anon':anon})

async def main():
 async with async_playwright() as p:
    browser=await p.chromium.launch(headless=True)
    shutil.copy(CUSTOMER_SESSION,Path('/root/.cache/lovable-auth/session.json'))
    customer=await signed_in_context(browser,viewport={'width':1280,'height':1800})
    page=await customer.new_page()
    sources=[]
    page.on('request',lambda r:sources.append(r) if '/rest/v1/bookings?' in r.url else None)
    page.on('pageerror',lambda e: print('PAGEERROR',e))
    try:
      await page.goto('http://localhost:8080/bookings/'+B,wait_until='domcontentloaded')
      await expect(page.get_by_role('button',name='Publish service review',exact=True)).to_be_visible()
      source=sources[-1]
      await page.get_by_role('button',name='Publish service review',exact=True).click()
      await expect(page.get_by_text('Choose a star rating for this service.',exact=True)).to_be_visible()
      await page.get_by_role('button',name='5 stars — Excellent',exact=True).click()
      await page.get_by_label('What should others know about Deep cleaning QA?',exact=True).fill('The deep cleaning was thorough and carefully finished.')
      await page.get_by_role('button',name='Publish service review',exact=True).click()
      await expect(page.get_by_role('heading',name='Your service review',exact=True)).to_be_visible()
      await expect(page.get_by_text('5 / 5 stars',exact=True)).to_be_visible()
      await page.reload(wait_until='domcontentloaded')
      await expect(page.get_by_role('heading',name='Your service review',exact=True)).to_be_visible()
      print('check 1 ok: star validation, service-specific review and persistence')
      result=await req(page,source,'POST','rpc/submit_booking_review',{'p_booking_id':B,'p_rating':1})
      assert result['status']>=400 and 'ALREADY_REVIEWED' in str(result['data']),result
      result=await req(page,source,'POST','rpc/submit_booking_review',{'p_booking_id':PENDING,'p_rating':5})
      assert result['status']>=400 and 'REVIEW_NOT_COMPLETE' in str(result['data']),result
      for stars in [0,6]:
        result=await req(page,source,'POST','rpc/submit_booking_review',{'p_booking_id':SPA,'p_rating':stars})
        assert result['status']>=400 and 'INVALID_RATING' in str(result['data']),result
      result=await req(page,source,'POST','rpc/submit_booking_review',{'p_booking_id':SPA,'p_rating':5,'p_body':'x'*1001})
      assert result['status']>=400 and 'REVIEW_TOO_LONG' in str(result['data']),result
      for method,body in [('PATCH',{'rating':1}),('DELETE',None),('POST',{'booking_id':SPA,'rating':5})]:
        result=await req(page,source,method,'reviews?booking_id=eq.'+B if method!='POST' else 'reviews',body)
        assert result['status']>=400,result
      print('check 2 ok: duplicate, unfinished, invalid, direct insert/edit/delete rejected')
      await page.goto('http://localhost:8080/bookings/'+PENDING,wait_until='domcontentloaded')
      await expect(page.get_by_test_id('booking-next')).to_have_text('Waiting for the provider to reply.')
      await expect(page.get_by_role('button',name='Publish service review',exact=True)).to_have_count(0)
      await page.goto('http://localhost:8080/bookings/'+SPA,wait_until='domcontentloaded')
      await expect(page.get_by_role('button',name='3 stars — Good',exact=True)).to_be_visible()
      await page.get_by_role('button',name='3 stars — Good',exact=True).click()
      await page.get_by_role('button',name='Publish service review',exact=True).click()
      await expect(page.get_by_role('heading',name='Your service review',exact=True)).to_be_visible()
      print('check 3 ok: unfinished booking hides form; stars-only spa review accepted')
      shutil.copy(OWNER_SESSION,Path('/root/.cache/lovable-auth/session.json'))
      owner=await signed_in_context(browser,viewport={'width':1280,'height':1800})
      op=await owner.new_page(); osources=[]
      op.on('request',lambda r:osources.append(r) if '/rest/v1/bookings?' in r.url else None)
      await op.goto('http://localhost:8080/bookings/'+B,wait_until='domcontentloaded')
      await expect(op.get_by_role('link',name='Message customer',exact=True)).to_be_visible()
      await expect(op.get_by_role('button',name='Publish service review',exact=True)).to_have_count(0)
      result=await req(op,osources[-1],'POST','rpc/submit_booking_review',{'p_booking_id':B,'p_rating':5})
      assert result['status']>=400 and 'NOT_ALLOWED' in str(result['data']),result
      result=await req(op,osources[-1],'PATCH','reviews?booking_id=eq.'+B,{'body':'Owner changed it'})
      assert result['status']>=400,result
      print('check 4 ok: business owner cannot submit or alter customer reviews')
      public=await browser.new_context(viewport={'width':1280,'height':1800}); pp=await public.new_page()
      await pp.goto('http://localhost:8080/providers/'+SLUG,wait_until='domcontentloaded')
      section=pp.get_by_role('region',name='Reviews from completed bookings',exact=True)
      await expect(section.get_by_text('The deep cleaning was thorough and carefully finished.',exact=True)).to_be_visible()
      await expect(section.get_by_role('heading',name='Spa treatment QA',exact=True)).to_be_visible()
      await expect(pp.get_by_label('4.0 out of 5 from 2 reviews',exact=True)).to_be_visible()
      await section.get_by_role('link',name='Deep cleaning QA',exact=True).click()
      await expect(section.get_by_role('heading',name='Spa treatment QA',exact=True)).to_have_count(0)
      await pp.reload(wait_until='domcontentloaded')
      await expect(section.get_by_role('heading',name='Deep cleaning QA',exact=True)).to_be_visible()
      result=await req(page,source,'POST','rpc/get_provider_reviews',{'p_provider_id':PROVIDER},anon=True)
      assert result['status']==200 and len(result['data'])==2,result
      assert all(set(r)=={'id','service_id','service_name','rating','body','created_at','total_count'} for r in result['data'])
      result=await req(page,source,'GET','reviews?select=*',anon=True)
      assert result['status']>=400,result
      result=await req(page,source,'POST','rpc/submit_booking_review',{'p_booking_id':B,'p_rating':5},anon=True)
      assert result['status']>=400,result
      print('check 5 ok: public service filtering, overall 4.0 average and private fields excluded')
      await pp.set_viewport_size({'width':390,'height':844})
      await expect(section.get_by_role('heading',name='Deep cleaning QA',exact=True)).to_be_visible()
      assert await pp.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
      await section.screenshot(path=str(ROOT/'mobile-reviews.png'))
      print('check 6 ok: phone layout has no horizontal overflow')
    except Exception:
      print('FAILED',page.url); print(await page.locator('body').aria_snapshot()); await page.screenshot(path=str(ROOT/'failure.png')); raise
    finally:
      shutil.copy(CUSTOMER_SESSION,Path('/root/.cache/lovable-auth/session.json'))
      await browser.close()
if __name__ == '__main__':
 asyncio.run(main())
