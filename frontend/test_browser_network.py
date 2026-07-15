import asyncio
from playwright.async_api import async_playwright

async def run():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()
        
        # We will listen to all requests made to the API
        api_requests = []
        page.on("request", lambda request: api_requests.append(request) if "/api/" in request.url else None)
        
        print("Navigating to login...")
        await page.goto("http://localhost:5173/login")
        await page.fill("input[type='email']", "developer.neyabofficial@gmail.com")
        await page.fill("input[type='password']", "12345678")
        await page.click("button[type='submit']")
        await page.wait_for_url("http://localhost:5173/dashboard", timeout=5000)
        
        print("Navigating to canons...")
        await page.goto("http://localhost:5173/canons")
        await page.wait_for_load_state("networkidle")
        
        print("\n--- Intercepted API Requests ---")
        for req in api_requests:
            print(f"URL: {req.url}")
            print(f"Method: {req.method}")
            print("Headers:")
            for k, v in req.headers.items():
                if k.lower() == "authorization":
                    print(f"  {k}: {v[:15]}...[REDACTED]")
                else:
                    print(f"  {k}: {v}")
            print("-" * 30)
            
        await browser.close()

if __name__ == "__main__":
    asyncio.run(run())
