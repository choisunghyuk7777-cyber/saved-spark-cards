"""Run with a fresh sandbox test-user session.
Usage: python3 src/test/library-isolation.py OTHER_TEST_OWNER_UUID OTHER_TEST_POST_UUID
Use only IDs returned from records created by the check, never real user rows.
"""
import asyncio
import sys
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

async def main():
    other_owner, other_post = sys.argv[1:3]
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await signed_in_context(browser)
        page = await context.new_page()
        access = {}
        def capture(request):
            if '/rest/v1/profiles' in request.url:
                access['base'] = request.url.split('/rest/v1/')[0]
                access['headers'] = {k: v for k, v in request.headers.items() if k in ('authorization', 'apikey')}
        page.on('request', capture)
        await page.goto('http://localhost:8080/', wait_until='domcontentloaded')
        await page.get_by_role('button', name='로그아웃', exact=True).wait_for(timeout=30000)
        await page.get_by_role('button', name='저장 목록 파일 올리기').wait_for(timeout=30000)
        assert await page.locator('li').count() == 0, 'Another account must not see the owner library'
        assert 'base' in access, 'Profile query must authenticate'
        base, headers = access['base'], access['headers']
        read = await context.request.get(f'{base}/rest/v1/saved_posts?user_id=eq.{other_owner}&select=id', headers=headers)
        assert read.status == 200 and await read.json() == [], 'Owner-only post reads'
        profile = await context.request.get(f'{base}/rest/v1/profiles?id=eq.{other_owner}&select=id', headers=headers)
        assert profile.status == 200 and await profile.json() == [], 'Owner-only profile reads'
        insert = await context.request.post(f'{base}/rest/v1/saved_posts', headers=headers, data={'user_id':other_owner,'source_key':'forbidden-ownership-test','category':'사업'})
        assert insert.status == 403 and (await insert.json()).get('code') == '42501', 'Cannot insert for another user'
        update = await context.request.patch(f'{base}/rest/v1/saved_posts?id=eq.{other_post}', headers={**headers,'Prefer':'return=representation'}, data={'summary':'forbidden update'})
        assert update.status == 200 and await update.json() == [], 'Cannot update another user post'
        delete = await context.request.delete(f'{base}/rest/v1/saved_posts?id=eq.{other_post}', headers={**headers,'Prefer':'return=representation'})
        assert delete.status == 200 and await delete.json() == [], 'Cannot delete another user post'
        print('PASS: another account cannot read posts/profiles or insert/update/delete owner posts')
        await browser.close()

asyncio.run(main())
