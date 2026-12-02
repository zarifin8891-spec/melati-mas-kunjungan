"""Build a synthetic layout fixture from the actual shell; no credentials or network."""
from pathlib import Path
import re
root=Path(__file__).resolve().parent.parent
source=(root/'index.html').read_text()
style=re.search(r'<style>(.*?)</style>',source,re.S).group(1)
shell=source[source.index('<div class="app"'):source.index('<div class="modal"')].replace('style="display:none"','style="display:flex"',1)
files=['crm-passwords.js','crm-messages.js','crm-appearance.js','navigation-fix.js','pie3d-dashboard-v23.js','crm-phone.js','crm-v2.js','crm-journey.js','crm-analytics.js','crm-unified.js','crm-inbox.js','crm-social-origin.js','crm-comments.js','crm-accessibility.js','crm-mobile.js','crm-history.js']
css=['crm-v2.css','crm-appearance.css','crm-premium-dark.css','crm-mobile.css','crm-messages.css','crm-passwords.css']
head='<!doctype html><html lang="id" data-mmr-color="navy"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><base href="../"><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data:; connect-src \'none\'; form-action \'none\'"><title>Uji HP — data sintetis</title><style>'+style+'</style>'+''.join('<link rel="stylesheet" href="'+p+'?v=mobile-20261202">' for p in css)+'</head><body data-user-role="admin" data-user-name="Sales Contoh">'
scripts='<script src="tools/mobile-fixture-data.js?v=mobile-20261202"></script>'+''.join('<script src="'+p+'?v=mobile-20261202" defer></script>' for p in files)
(root/'tools/mobile-fixture.html').write_text(head+shell+scripts+'</body></html>')
