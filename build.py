from pathlib import Path
import json

src = Path(__file__).parent / 'src'
page = (src / 'page.html').read_text()
app = (src / 'app.js').read_text().replace('"__CSV__"', json.dumps((src.parent / 'examples/batch.csv').read_text()))
app = app.replace('"__PAST__"', json.dumps((src.parent / 'examples/invoices.csv').read_text()))
(src.parent / 'DockProof.html').write_text(page.replace('/*ENGINE*/', (src / 'engine.js').read_text()).replace('/*APP*/', app))
