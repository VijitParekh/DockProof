from pathlib import Path
import sys, json, os
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from verify import verify
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'))
    for width in [390,1280]:
        page = browser.new_page(viewport={'width':width,'height':900})
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.set_default_timeout(3500)
        page.goto(Path('DockProof.html').resolve().as_uri())
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        page.get_by_text('Other',exact=True).click()
        page.get_by_text('Other',exact=True).click()
        assert page.is_disabled('#save')
        page.click('#undo')
        page.click('#reset')
        for _ in range(12):
            if not page.locator('#demo').count(): break
            page.click('#demo')
        assert 'Every line agrees' in page.inner_text('#ask')
        with page.expect_download() as download:
            page.click('#save')
        data=json.loads(download.value.path().read_text())
        print(width,verify(data),len(data['history']))
        if width==1280:
            Path('examples/evidence.json').write_text(json.dumps(data,indent=2))
        data['ranges'][0][0]+=1
        try: verify(data)
        except ValueError: pass
        else: raise AssertionError('accepted altered fee')
        page.click('#edit summary')
        page.fill('#csv','bad')
        page.click('#apply')
        assert page.inner_text('#error')
        page.fill('#csv','id,dwell,early,count\nB,40,0,1')
        page.click('#apply')
        assert '1 of 1 lines fixed' in page.inner_text('#report')
        page.click('#edit summary')
        page.set_input_files('#pastFile','examples/invoices.csv')
        page.set_input_files('#batchFile','examples/batch.csv')
        page.wait_for_function("document.querySelector('#csv').value.includes('AZ-41')")
        page.click('#apply')
        assert '14 policies remain' in page.text_content('#status')
        assert not page.locator('#demo').count()
        page.click('#edit summary')
        page.fill('#past','id,dwell,early,fee\nX,10,0,1.00')
        page.click('#apply')
        assert 'Invoice X' in page.inner_text('#ask') and page.is_disabled('#save')
        assert not errors,errors
    browser.close()
