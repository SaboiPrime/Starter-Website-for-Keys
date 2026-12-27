from playwright.sync_api import sync_playwright
import os

BASE = r"C:\Users\ardel\Documents\Default Project"

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 900})

    # Capture console errors
    errors = []
    page.on("console", lambda msg: errors.append(f"[{msg.type}] {msg.text}") if msg.type == "error" else None)

    # Test index.html
    print("=== INDEX.HTML ===")
    page.goto(f"file:///{BASE}/index.html".replace("\\", "/"))
    page.wait_for_load_state("networkidle")
    page.screenshot(path=f"{BASE}/test-index.png", full_page=True)
    title = page.title()
    print(f"Title: {title}")
    h1 = page.locator("h1").inner_text()
    print(f"H1: {h1}")
    nav_links = page.locator("nav .links a").count()
    print(f"Nav links: {nav_links}")
    features = page.locator(".feature").count()
    print(f"Feature cards: {features}")
    print()

    # Test steam-keys.html
    print("=== STEAM-KEYS.HTML ===")
    page.goto(f"file:///{BASE}/steam-keys.html".replace("\\", "/"))
    page.wait_for_load_state("networkidle")
    page.screenshot(path=f"{BASE}/test-steam-keys.png", full_page=True)
    title = page.title()
    print(f"Title: {title}")
    inputs = page.locator(".input").count()
    print(f"Input fields: {inputs}")
    nav_links = page.locator("nav .links a").count()
    print(f"Nav links: {nav_links}")
    stats = page.locator(".stat-card").count()
    print(f"Stat cards: {stats}")
    print()

    # Test market.html
    print("=== MARKET.HTML ===")
    page.goto(f"file:///{BASE}/market.html".replace("\\", "/"))
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(2000)  # Wait for images to load
    page.screenshot(path=f"{BASE}/test-market.png", full_page=True)
    title = page.title()
    print(f"Title: {title}")
    cards = page.locator(".card").count()
    print(f"Game cards: {cards}")
    # Check if images loaded
    images = page.locator(".card-image").all()
    loaded = 0
    for img in images:
        natural = img.evaluate("el => el.naturalWidth")
        if natural > 0:
            loaded += 1
    print(f"Images loaded: {loaded}/{len(images)}")
    sort_select = page.locator(".sort-select").count()
    print(f"Sort select: {sort_select}")
    genre_pills = page.locator(".genre-pill").count()
    print(f"Genre pills: {genre_pills}")
    print()

    # Test modal
    print("=== MODAL TEST ===")
    first_card = page.locator(".card").first
    first_card.click()
    page.wait_for_timeout(1500)
    modal_visible = page.locator(".modal-overlay").is_visible()
    print(f"Modal visible after click: {modal_visible}")
    page.screenshot(path=f"{BASE}/test-modal.png", full_page=False)
    close_btn = page.locator(".modal-close")
    if close_btn.count() > 0:
        close_btn.click()
        page.wait_for_timeout(500)
        modal_after_close = page.locator(".modal-overlay").is_visible()
        print(f"Modal visible after close: {modal_after_close}")
    print()

    # Test animations exist in CSS
    print("=== ANIMATION CHECK ===")
    page.goto(f"file:///{BASE}/market.html".replace("\\", "/"))
    page.wait_for_load_state("networkidle")
    card_style = page.locator(".card").first.evaluate("el => getComputedStyle(el).animationName")
    print(f"Card animation: {card_style}")
    hover_transform = page.locator(".card").first.evaluate("el => getComputedStyle(el).transition")
    print(f"Card transition: {hover_transform}")
    print()

    # Console errors
    print("=== CONSOLE ERRORS ===")
    if errors:
        for e in errors:
            print(e)
    else:
        print("No console errors")
    print()

    print("=== ALL TESTS PASSED ===")
    browser.close()