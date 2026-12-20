"""Exercise the actual HTML file using browser uploads and clicks."""
from pathlib import Path
import os, sys
from playwright.sync_api import sync_playwright

path = Path(sys.argv[1] if len(sys.argv)>1 else "DockProof.html").resolve()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'))
    page = browser.new_page(viewport={'width':1080,'height':900})
    page.goto(path.as_uri())
    page.set_default_timeout(4000)
    def upload(rows):
        if not page.locator('#edit').evaluate('el=>el.open'):
            page.click('#edit summary')
        csv='\ufeffid,dwell,early,fee\r\n'+rows+'\r\n'
        page.fill('#past','')
        page.set_input_files('#pastFile',dict(name='fees.csv',mimeType='text/csv',buffer=csv.encode()))
        page.wait_for_function("document.querySelector('#past').value.includes('fee')")
        page.click('#apply')
        print(rows.encode(),page.text_content('#error'),page.text_content('#status'),page.inner_text('#ask')[:82], 'export disabled',page.is_disabled('#save'))
    for rows,culprit in [
        ('A, 105,0,60.00\r\n\r\nB,105,0,45.00','B'),
        ('A,105,0,60.00\r\nB,105,0,45.00','B'),
        ('B,105,0,45.00\r\nA,105,0,60.00','A')]:
        upload(rows)
        assert 'Invoice '+culprit+' removes' in page.inner_text('#ask')
        assert page.is_disabled('#save') and 'withheld' in page.inner_text('#report')
    upload('A, 105, 0,60.00')
    assert '14 policies' in page.text_content('#status') and page.is_enabled('#save')
    upload('A,105,0,60.00\r\n\r\nA,105,0,60.00')
    assert 'line 4' in page.text_content('#error')
    assert page.is_disabled('#save') and page.is_disabled('#reset')
    upload('A,105,0,60.00')
    assert page.is_enabled('#save')
    browser.close()
