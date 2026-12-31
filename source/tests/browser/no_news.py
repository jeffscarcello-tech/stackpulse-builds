"""Import this after Playwright: the tests start with what's-new switched off, so its card never lies over what they tap.
whatsnew.test.mjs tests the card itself."""
from playwright.async_api import Browser
_ctx = Browser.new_context
async def new_context(self, *a, **k):
    c = await _ctx(self, *a, **k); await c.add_init_script("try{localStorage.setItem('stackpulse_lastbuild','off')}catch(e){}"); return c
Browser.new_context = new_context
