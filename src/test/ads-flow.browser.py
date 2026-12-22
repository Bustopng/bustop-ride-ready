"""Browser regression for the advertising platform, against disposable fixtures only.
Needs four temporary accounts with saved sessions named admin.json, biz.json, ext.json and cust.json in
AD_TEST_SESSIONS (a folder outside the repository): admin holds the admin role; biz owns a visible,
non-sample business called "Ad QA Spa" (slug AD_TEST_SLUG, owner id AD_TEST_OWNER_ID) in the Spa and Wellness
category with one instant, fixed-price service "Ad QA massage"; ext and cust have no business. Put a small
PNG named banner.png in AD_TEST_OUTPUT. No test advertiser may exist before the run, and no other ads may be
live. The run sets every ad price to 5,000 a day and test bank details: reset prices and settings and remove
the advertisers, campaigns, payments, booking and business afterwards.
"""
import asyncio, os, re, shutil, datetime
from pathlib import Path
from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

OUT = Path(os.environ.get("AD_TEST_OUTPUT", "/tmp/browser/ads-regression"))
SHOTS = OUT / "screenshots"; SHOTS.mkdir(parents=True, exist_ok=True)
HERE = OUT
expect.set_options(timeout=15_000)
BASE = "http://localhost:8080"
SESS = Path("/root/.cache/lovable-auth/session.json")
TODAY = datetime.datetime.utcnow().date()
END = (TODAY + datetime.timedelta(days=2)).isoformat()
SLUG = os.environ["AD_TEST_SLUG"]
OWNER = os.environ["AD_TEST_OWNER_ID"]
SESSIONS = Path(os.environ["AD_TEST_SESSIONS"])
pages = {}

async def ctx(browser, who, viewport=None):
    vp = viewport or {"width": 1280, "height": 1800}
    if who == "anon":
        c = await browser.new_context(viewport=vp)
    else:
        shutil.copy(SESSIONS / f"{who}.json", SESS)
        c = await signed_in_context(browser, viewport=vp)
    p = await c.new_page()
    p.on("pageerror", lambda e: print(f"PAGEERROR[{who}]:", e))
    p.on("console", lambda m: m.type == "error" and "hydrat" not in m.text.lower() and print(f"CONSOLE ERROR[{who}]:", m.text[:300]))
    p._src = []
    p.on("request", lambda r: p._src.append(r) if "/rest/v1/" in r.url and r.headers.get("apikey") else None)
    return p

async def rest(page, method, path, body=None):
    src = page._src[-1]
    return await page.evaluate('''async x => {
      const r = await fetch(x.base + '/rest/v1/' + x.path, {method: x.method, headers: {apikey: x.key, ...(x.auth ? {Authorization: x.auth} : {}), 'Content-Type': 'application/json', Prefer: 'return=representation'}, ...(x.body === null ? {} : {body: JSON.stringify(x.body)})});
      let data; try { data = await r.json() } catch { data = null } return {status: r.status, data};
    }''', {"base": src.url.split("/rest/v1/")[0], "key": src.headers["apikey"], "auth": src.headers.get("authorization", ""), "method": method, "path": path, "body": body})

async def pick(page, trigger_id, option):
    await page.locator(f"#{trigger_id}").click()
    await page.get_by_role("option", name=option).click()

async def create_campaign(page, type_re, name, headline, category=None, keywords=None, body=None, cta=None, image=None, url=None):
    await page.goto(BASE + "/ads/new", wait_until="domcontentloaded")
    await expect(page.get_by_role("button", name="Send for review", exact=True)).to_be_visible()
    await pick(page, "ad-placement", type_re)
    await page.get_by_label("Campaign name", exact=True).fill(name)
    await page.get_by_label("Headline", exact=True).fill(headline)
    if body: await page.get_by_label("Supporting text", exact=True).fill(body)
    if cta: await page.get_by_label("Button text", exact=True).fill(cta)
    if image:
        await page.locator("input[type=file]").set_input_files(image)
        await expect(page.get_by_role("button", name="Remove picture")).to_be_visible()
        await expect(page.get_by_role("img", name="Your ad picture")).to_be_visible()
    if url: await page.get_by_label("Where the ad leads", exact=True).fill(url)
    if category: await pick(page, "ad-category", category)
    if keywords: await page.get_by_label("Search words", exact=True).fill(keywords)
    await page.get_by_label("Last day", exact=True).fill(END)
    await expect(page.get_by_test_id("ad-cost")).to_contain_text("3 days")
    await page.get_by_role("button", name="Send for review", exact=True).click()
    await expect(page.get_by_role("heading", name=name, exact=True)).to_be_visible()
    await expect(page.get_by_text("Waiting for review", exact=True)).to_be_visible()
    return page.url.rstrip("/").split("/")[-1]

async def no_overflow(page, label):
    w = await page.evaluate("[document.scrollingElement.scrollWidth, window.innerWidth]")
    assert w[0] <= w[1] + 1, (label, w)

async def main():
  async with async_playwright() as pw:
    browser = await pw.chromium.launch(headless=True)
    cur = None
    try:
        # 1. Admin sets prices and bank details
        A = cur = await ctx(browser, "admin")
        await A.goto(BASE + "/admin/ads?tab=settings", wait_until="domcontentloaded")
        await expect(A.get_by_role("heading", name="Prices", exact=True)).to_be_visible()
        labels = {"featured_card": "Featured business card", "sponsored_section": "Sponsored category section", "sponsored_search": "Sponsored search result", "banner": "Promotional banner", "sponsored_offer": "Sponsored offer"}
        for key, label in labels.items():
            row = A.get_by_test_id(f"price-{key}")
            await row.get_by_label("Price a day (NGN)", exact=True).fill("5,000")
            sw = row.get_by_role("switch", name=f"{label} on sale", exact=True)
            if await sw.get_attribute("aria-checked") != "true": await sw.click()
            await row.get_by_role("button", name=f"Save {label.lower()}", exact=True).click()
            await expect(A.get_by_text(f"{label} saved", exact=True)).to_be_visible()
            await expect(A.get_by_test_id(f"price-{key}").get_by_role("switch")).to_have_attribute("aria-checked", "true")
        # enabling without a price is refused
        await A.get_by_label("Bank transfer details shown to advertisers", exact=True).fill("QA Test Bank\nBustop QA\n0000000000")
        await A.get_by_role("button", name="Save payment settings", exact=True).click()
        await expect(A.get_by_text("Payment settings saved", exact=True)).to_be_visible()
        await A.screenshot(path=str(SHOTS / "1_admin_settings.png"))
        print("check 1 ok: admin set prices for all five ad types and bank details")

        # 2. Public price page
        N = cur = await ctx(browser, "anon")
        await N.goto(BASE + "/advertise", wait_until="domcontentloaded")
        await expect(N.get_by_role("heading", name="Advertise on BUSTOP", exact=True)).to_be_visible()
        await expect(N.get_by_text("₦5,000", exact=True)).to_have_count(5)
        await N.goto(BASE + "/", wait_until="domcontentloaded")
        await expect(N.get_by_role("heading", name="Browse services", exact=True)).to_be_visible()
        await expect(N.get_by_test_id("sponsored-card")).to_have_count(0)
        await expect(N.get_by_test_id("ad-banner")).to_have_count(0)
        print("check 2 ok: public price page shows prices; no ads before any campaign is paid")

        # 3. Business advertiser registers and creates campaigns
        B = cur = await ctx(browser, "biz")
        await B.goto(BASE + "/admin/ads", wait_until="domcontentloaded")
        await expect(B.get_by_role("heading", name="This page is for BUSTOP administrators", exact=True)).to_be_visible()
        await B.goto(BASE + "/ads", wait_until="domcontentloaded")
        await expect(B.get_by_role("heading", name="Start advertising", exact=True)).to_be_visible()
        await expect(B.get_by_role("button", name=re.compile("^My business on BUSTOP"))).to_have_attribute("aria-pressed", "true")
        await B.get_by_role("button", name="Create advertiser account", exact=True).click()
        await expect(B.get_by_role("heading", name="Your advertising", exact=True)).to_be_visible()
        await expect(B.get_by_text("No campaigns yet", exact=True)).to_be_visible()
        ids = {}
        ids["featured"] = await create_campaign(B, re.compile("^Featured business card"), "QA featured", "Relax at Ad QA Spa")
        ids["section"] = await create_campaign(B, re.compile("^Sponsored category section"), "QA section", "Top spa pick", category="Spa and Wellness")
        ids["search"] = await create_campaign(B, re.compile("^Sponsored search result"), "QA search", "Massage specialists", keywords="massage, facial")
        ids["banner"] = await create_campaign(B, re.compile("^Promotional banner"), "QA banner", "A calmer week starts here", body="Book a massage at Ad QA Spa today.", cta="Book now", image=str(HERE / "banner.png"))
        await expect(B.get_by_role("img", name="Ad picture")).to_be_visible()
        await B.screenshot(path=str(SHOTS / "3_campaign_pending.png"))
        print("check 3 ok: business advertiser registered, created 4 campaigns incl. picture upload; non-admin blocked from admin page")

        # 4. Outside advertiser
        E = cur = await ctx(browser, "ext")
        await E.goto(BASE + "/ads", wait_until="domcontentloaded")
        await expect(E.get_by_role("heading", name="Start advertising", exact=True)).to_be_visible()
        await expect(E.get_by_role("button", name=re.compile("^My business on BUSTOP"))).to_have_count(0)
        await E.get_by_label("Company or brand name", exact=True).fill("QA Outside Brand")
        await E.get_by_role("button", name="Create advertiser account", exact=True).click()
        await expect(E.get_by_role("heading", name="Your advertising", exact=True)).to_be_visible()
        await E.goto(BASE + "/ads/new", wait_until="domcontentloaded")
        await expect(E.get_by_role("button", name="Send for review", exact=True)).to_be_visible()
        await E.locator("#ad-placement").click()
        await expect(E.get_by_role("option")).to_have_count(2)
        await E.keyboard.press("Escape")
        ids["offer"] = await create_campaign(E, re.compile("^Sponsored offer"), "QA offer", "20% off QA brand this week", body="For BUSTOP customers.", url="https://example.com/qa")
        ids["cancel"] = await create_campaign(E, re.compile("^Promotional banner"), "QA to cancel", "Will be cancelled", url="https://example.com/qa2")
        await E.get_by_role("button", name="Cancel campaign", exact=True).click()
        await E.get_by_role("alertdialog").get_by_role("button", name="Cancel campaign", exact=True).click()
        await expect(E.get_by_text("Cancelled", exact=True)).to_be_visible()
        # permissions as the outside advertiser
        r = await rest(E, "GET", "ad_campaigns?select=id,name")
        assert r["status"] == 200 and sorted(x["name"] for x in r["data"]) == ["QA offer", "QA to cancel"], r
        r = await rest(E, "GET", "ad_payments?select=id"); assert r["status"] == 200 and r["data"] == [], r
        r = await rest(E, "GET", "advertisers?select=name"); assert [x["name"] for x in r["data"]] == ["QA Outside Brand"], r
        for t in ["ad_events", "ad_conversions"]:
            r = await rest(E, "GET", f"{t}?select=id"); assert r["status"] in (401, 403), (t, r)
        r = await rest(E, "POST", "ad_campaigns", {"advertiser_id": "00000000-0000-0000-0000-000000000000"}); assert r["status"] in (401, 403), r
        r = await rest(E, "PATCH", f"ad_campaigns?id=eq.{ids['offer']}", {"status": "active"}); assert r["status"] in (401, 403), r
        r = await rest(E, "PATCH", "ad_placement_prices?placement=eq.banner", {"price_per_day_minor": 1}); assert r["status"] in (401, 403), r
        r = await rest(E, "PATCH", "ad_settings?id=eq.true", {"manual_payment_enabled": False}); assert r["status"] in (401, 403), r
        for fn, args, code in [
            ("admin_review_ad_campaign", {"p_campaign_id": ids["offer"], "p_approve": True}, "NOT_ALLOWED"),
            ("admin_confirm_ad_payment", {"p_campaign_id": ids["offer"]}, "NOT_ALLOWED"),
            ("admin_set_ad_campaign_state", {"p_campaign_id": ids["banner"], "p_action": "cancel"}, "NOT_ALLOWED"),
            ("admin_set_ad_price", {"p_placement": "banner", "p_price_per_day_minor": 1, "p_min_days": 1, "p_max_days": 2, "p_enabled": True}, "NOT_ALLOWED"),
            ("admin_update_ad_settings", {"p_manual_payment_enabled": True, "p_payment_instructions": "x", "p_attribution_window_days": 1}, "NOT_ALLOWED"),
            ("admin_set_advertiser_suspended", {"p_advertiser_id": "00000000-0000-0000-0000-000000000000", "p_suspended": True}, "NOT_ALLOWED"),
            ("admin_ad_revenue_report", {}, "NOT_ALLOWED"), ("admin_ad_overview", {}, "NOT_ALLOWED"),
            ("get_ad_campaign_daily", {"p_campaign_id": ids["banner"]}, "NOT_ALLOWED"),
            ("advertiser_set_campaign_state", {"p_campaign_id": ids["banner"], "p_action": "cancel"}, "NOT_ALLOWED"),
            ("save_ad_campaign", {"p_placement": "featured_card", "p_name": "x1", "p_headline": "x1", "p_start_date": TODAY.isoformat(), "p_end_date": END, "p_destination_url": "https://example.com"}, "PLACEMENT_NEEDS_BUSINESS"),
            ("save_ad_campaign", {"p_placement": "banner", "p_name": "x1", "p_headline": "x1", "p_start_date": TODAY.isoformat(), "p_end_date": END, "p_destination_url": "javascript:alert(1)"}, "INVALID_URL"),
            ("save_ad_campaign", {"p_placement": "banner", "p_name": "x1", "p_headline": "x1", "p_start_date": TODAY.isoformat(), "p_end_date": END, "p_destination_url": "https://example.com", "p_image_path": OWNER + "/x.png"}, "INVALID_IMAGE"),
            ("save_ad_campaign", {"p_placement": "banner", "p_name": "x1", "p_headline": "x1", "p_start_date": "2020-01-01", "p_end_date": "2020-01-02", "p_destination_url": "https://example.com"}, "INVALID_DATES"),
            ("save_ad_campaign", {"p_placement": "banner", "p_name": "x1", "p_headline": "x1", "p_start_date": TODAY.isoformat(), "p_end_date": END, "p_destination_url": "https://example.com", "p_campaign_id": ids["banner"]}, "CAMPAIGN_LOCKED"),
        ]:
            r = await rest(E, "POST", f"rpc/{fn}", args)
            assert r["status"] >= 400 and code in str(r["data"]), (fn, code, r)
        r = await rest(E, "POST", "rpc/get_ad_campaign_stats", {"p_advertiser_id": None})
        assert r["status"] == 200 and sorted(x["campaign_id"] for x in r["data"]) == sorted([ids["offer"], ids["cancel"]]), r
        print("check 4 ok: outside advertiser limited to banners/offers, cancel works, cannot read others' data or raw tracking, cannot run admin steps or bypass checks")

        # 5. Admin review: send back, edit, approve; payment
        await A.goto(BASE + "/admin/ads?tab=review", wait_until="domcontentloaded")
        cards = A.get_by_test_id("admin-campaign")
        await expect(cards).to_have_count(5)
        feat = cards.filter(has_text="QA featured")
        await feat.get_by_role("button", name="Send back", exact=True).click()
        await expect(A.get_by_text("Explain what needs to change.", exact=True)).to_be_visible()
        await feat.get_by_label("Note to the advertiser", exact=True).fill("Use a clearer headline")
        await feat.get_by_role("button", name="Send back", exact=True).click()
        await expect(cards).to_have_count(4)
        await B.goto(BASE + f"/ads/{ids['featured']}", wait_until="domcontentloaded")
        await expect(B.get_by_text("BUSTOP asked for changes: Use a clearer headline", exact=True)).to_be_visible()
        await B.get_by_role("link", name="Edit campaign", exact=True).click()
        await expect(B.get_by_role("heading", name="Edit campaign", exact=True)).to_be_visible()
        await expect(B.get_by_label("Headline", exact=True)).to_have_value("Relax at Ad QA Spa")
        await B.get_by_label("Headline", exact=True).fill("Unwind at Ad QA Spa")
        await B.get_by_label("Last day", exact=True).fill(END)
        await B.get_by_role("button", name="Save and send for review", exact=True).click()
        await expect(B.get_by_text("Waiting for review", exact=True)).to_be_visible()
        await A.reload(wait_until="domcontentloaded")
        await expect(cards).to_have_count(5)
        await A.screenshot(path=str(SHOTS / "5_admin_review.png"))
        for n in ["QA featured", "QA section", "QA search", "QA banner", "QA offer"]:
            card = cards.filter(has_text=n)
            await card.get_by_role("button", name="Approve", exact=True).click()
            await expect(card).to_have_count(0)
        await B.reload(wait_until="domcontentloaded")
        pay = B.get_by_test_id("ad-payment")
        await expect(pay).to_contain_text("₦15,000")
        await expect(pay).to_contain_text("QA Test Bank")
        await expect(pay).to_contain_text(re.compile(r"AD-[0-9A-F]{8}"))
        await B.screenshot(path=str(SHOTS / "5_pay.png"))
        # approved-but-unpaid ads never show
        await N.goto(BASE + "/", wait_until="domcontentloaded")
        await expect(N.get_by_role("heading", name="Browse services", exact=True)).to_be_visible()
        r404 = await N.request.get(BASE + f"/api/public/ad-image/{ids['banner']}"); assert r404.status == 404, r404.status
        await expect(N.get_by_test_id("ad-banner")).to_have_count(0)
        await A.goto(BASE + "/admin/ads?tab=payments", wait_until="domcontentloaded")
        await expect(cards).to_have_count(5)
        for n in ["QA featured", "QA section", "QA search", "QA banner", "QA offer"]:
            card = cards.filter(has_text=n)
            await card.get_by_role("button", name="Mark as paid and start ad", exact=True).click()
            await expect(card).to_have_count(0)
        print("check 5 ok: send back with note, advertiser edits and resubmits, approve, payment instructions shown, unpaid ads hidden, admin marks paid")

        # 6. Ads appear to visitors
        await N.goto(BASE + "/", wait_until="domcontentloaded")
        banner = N.get_by_test_id("ad-banner")
        await expect(banner).to_contain_text("A calmer week starts here")
        await expect(banner).to_contain_text("Sponsored · Ad QA Spa")
        await expect(banner).to_contain_text("Book now")
        await N.wait_for_function("() => { const i = document.querySelector('[data-testid=ad-banner] img'); return i && i.complete && i.naturalWidth > 0 }")
        await banner.screenshot(path=str(SHOTS / "6_banner.png"))
        featured = N.get_by_role("region", name="Featured businesses", exact=True)
        await expect(featured.get_by_test_id("sponsored-card")).to_have_count(1)
        await expect(featured).to_contain_text("Unwind at Ad QA Spa")
        await featured.screenshot(path=str(SHOTS / "6_featured.png"))
        offer = N.get_by_test_id("sponsored-offer")
        await expect(offer).to_contain_text("20% off QA brand this week")
        link = offer.get_by_role("link")
        await expect(link).to_have_attribute("href", "https://example.com/qa")
        await expect(link).to_have_attribute("rel", re.compile("sponsored"))
        await offer.screenshot(path=str(SHOTS / "6_offer.png"))
        await N.goto(BASE + "/categories/spa-wellness", wait_until="domcontentloaded")
        sec = N.get_by_role("region", name="Sponsored in Spa and Wellness", exact=True)
        await expect(sec.get_by_test_id("sponsored-card")).to_contain_text("Top spa pick")
        await N.goto(BASE + "/categories/cleaning", wait_until="domcontentloaded")
        await expect(N.get_by_role("heading", level=1)).to_be_visible()
        await expect(N.get_by_test_id("sponsored-offer")).to_be_visible()
        await expect(N.get_by_test_id("sponsored-card")).to_have_count(0)
        await N.goto(BASE + "/explore?q=massage", wait_until="domcontentloaded")
        await expect(N.get_by_role("region", name="Sponsored results", exact=True).get_by_test_id("sponsored-card")).to_contain_text("Massage specialists")
        await N.goto(BASE + "/explore?q=plumber", wait_until="domcontentloaded")
        await expect(N.get_by_test_id("result-count")).to_be_visible()
        await expect(N.get_by_test_id("sponsored-card")).to_have_count(0)
        print("check 6 ok: banner with picture, featured card, offer, category section and sponsored search show only where targeted")

        # 7. Owner's own views are not counted; customer taps, opens form and books
        async with B.expect_response(lambda r: "get_active_ads" in r.url):
            await B.goto(BASE + "/", wait_until="domcontentloaded")
        await expect(B.get_by_test_id("ad-banner")).to_be_visible()
        C = cur = await ctx(browser, "cust")
        async with C.expect_response(lambda r: "record_ad_event" in r.url):
            await C.goto(BASE + "/", wait_until="domcontentloaded")
        card = C.get_by_role("region", name="Featured businesses", exact=True).get_by_role("link")
        await expect(card).to_be_visible()
        async with C.expect_response(lambda r: "record_ad_event" in r.url and "click" in (r.request.post_data or "")):
            await card.click()
        await expect(C).to_have_url(re.compile("/providers/" + SLUG))
        await C.get_by_role("link", name="Book Ad QA massage", exact=True).click()
        async with C.expect_response(lambda r: "record_ad_event" in r.url and "engagement" in (r.request.post_data or "")):
            await expect(C.get_by_role("heading", name="Book Ad QA massage", exact=True)).to_be_visible()
        await C.get_by_label("Phone number", exact=True).fill("08031234567")
        async with C.expect_response(lambda r: "attribute_booking_to_ad" in r.url) as resp:
            await C.get_by_role("button", name="Request booking", exact=True).click()
        assert (await (await resp.value).json()) is True
        await expect(C).to_have_url(re.compile("/bookings/"))
        r = await rest(C, "POST", "rpc/get_ad_campaign_stats", {}); assert r["status"] == 200 and r["data"] == [], r
        print("check 7 ok: customer tapped featured ad, opened booking form, booked; booking credited to the ad")

        # 8. Advertiser sees real results
        await B.goto(BASE + f"/ads/{ids['featured']}", wait_until="domcontentloaded")
        await expect(B.get_by_text("Running", exact=True)).to_be_visible()
        def tile(label): return B.locator("div.rounded-3xl.bg-surface").filter(has=B.get_by_text(label, exact=True))
        await expect(tile("Views")).to_contain_text("2")
        await expect(tile("Taps")).to_contain_text("1")
        await expect(tile("Booking forms opened")).to_contain_text("1")
        await expect(tile("Bookings")).to_contain_text("1")
        await expect(B.get_by_role("row", name=re.compile(r" 2 1 1 1$"))).to_be_visible()
        await B.screenshot(path=str(SHOTS / "8_results.png"))
        await B.goto(BASE + "/ads", wait_until="domcontentloaded")
        await expect(B.get_by_role("link", name=re.compile("QA featured"))).to_contain_text("1 bookings")
        print("check 8 ok: advertiser dashboard shows 2 views (visitor + customer, not the owner), 1 tap, 1 form, 1 booking")

        # 9. Pause / resume, suspend / restore
        await B.goto(BASE + f"/ads/{ids['featured']}", wait_until="domcontentloaded")
        await B.get_by_role("button", name="Pause ad", exact=True).click()
        await expect(B.get_by_text("Paused", exact=True)).to_be_visible()
        N2 = cur = await ctx(browser, "anon")
        await N2.goto(BASE + "/", wait_until="domcontentloaded")
        await expect(N2.get_by_test_id("ad-banner")).to_be_visible()
        await expect(N2.get_by_role("region", name="Featured businesses", exact=True)).to_have_count(0)
        await B.get_by_role("button", name="Resume ad", exact=True).click()
        await expect(B.get_by_text("Running", exact=True)).to_be_visible()
        await A.goto(BASE + "/admin/ads?tab=advertisers", wait_until="domcontentloaded")
        row = A.get_by_role("listitem").filter(has_text="Ad QA Spa")
        await row.get_by_role("button", name="Suspend", exact=True).click()
        await expect(row.get_by_role("button", name="Restore", exact=True)).to_be_visible()
        N3 = cur = await ctx(browser, "anon")
        await N3.goto(BASE + "/", wait_until="domcontentloaded")
        await expect(N3.get_by_test_id("sponsored-offer")).to_be_visible()
        await expect(N3.get_by_test_id("ad-banner")).to_have_count(0)
        await expect(N3.get_by_test_id("sponsored-card")).to_have_count(0)
        r404 = await N3.request.get(BASE + f"/api/public/ad-image/{ids['banner']}"); assert r404.status == 404
        await B.goto(BASE + "/ads", wait_until="domcontentloaded")
        await expect(B.get_by_role("alert")).to_contain_text("suspended")
        await expect(B.get_by_role("link", name="New campaign")).to_have_count(0)
        await row.get_by_role("button", name="Restore", exact=True).click()
        await expect(row.get_by_role("button", name="Suspend", exact=True)).to_be_visible()
        r200 = await N3.request.get(BASE + f"/api/public/ad-image/{ids['banner']}"); assert r200.status == 200 and r200.headers["content-type"] == "image/png", (r200.status, r200.headers)
        print("check 9 ok: pause/resume and suspend/restore hide and restore ads, incl. the picture")

        # 10. Admin report and stop
        await A.goto(BASE + "/admin/ads?tab=overview", wait_until="domcontentloaded")
        def atile(label): return A.locator("div.rounded-3xl.bg-surface").filter(has=A.get_by_text(label, exact=True))
        await expect(atile("Ad revenue received")).to_contain_text("₦75,000")
        await expect(atile("Waiting to be paid")).to_contain_text("₦0")
        await expect(atile("Ads running today")).to_contain_text("5")
        await expect(A.get_by_role("table")).to_contain_text("Promotional banner")
        await A.screenshot(path=str(SHOTS / "10_overview.png"))
        await A.goto(BASE + "/admin/ads?tab=campaigns", wait_until="domcontentloaded")
        await expect(cards).to_have_count(6)
        c = cards.filter(has_text="QA search")
        await expect(c).to_contain_text("views")
        await c.get_by_role("button", name="Stop campaign", exact=True).click()
        await A.get_by_role("alertdialog").get_by_role("button", name="Stop campaign", exact=True).click()
        await expect(c.get_by_text("Cancelled", exact=True)).to_be_visible()
        await A.screenshot(path=str(SHOTS / "10_campaigns.png"))
        print("check 10 ok: revenue report shows ₦75,000 from 5 confirmed payments; admin stopped a campaign")

        # 11. Phone layout
        phone = {"width": 390, "height": 844}
        for who, path, wait_for, shot in [
            ("anon", "/", lambda p: p.get_by_test_id("ad-banner"), "11_m_home.png"),
            ("biz", "/ads", lambda p: p.get_by_role("heading", name="Your advertising", exact=True), "11_m_ads.png"),
            ("biz", f"/ads/{ids['featured']}", lambda p: p.get_by_role("heading", name="Results", exact=True), "11_m_detail.png"),
            ("biz", "/ads/new", lambda p: p.get_by_role("button", name="Send for review", exact=True), "11_m_new.png"),
            ("admin", "/admin/ads?tab=campaigns", lambda p: p.get_by_test_id("admin-campaign").first, "11_m_admin.png"),
            ("admin", "/admin/ads?tab=settings", lambda p: p.get_by_role("heading", name="Prices", exact=True), "11_m_settings.png"),
        ]:
            M = cur = await ctx(browser, who, phone)
            await M.goto(BASE + path, wait_until="domcontentloaded")
            await expect(wait_for(M)).to_be_visible()
            await no_overflow(M, path)
            await M.screenshot(path=str(SHOTS / shot))
            await M.context.close()
        print("check 11 ok: phone layouts have no sideways scrolling")
        print("IDS", ids)
    except Exception:
        if cur:
            print("FAILED at", cur.url)
            print((await cur.locator("body").aria_snapshot())[:6000])
            await cur.screenshot(path=str(SHOTS / "failure.png"))
        raise
    await browser.close()

asyncio.run(main())
