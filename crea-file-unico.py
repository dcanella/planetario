"""Unisce la pagina e i suoi script in planetario-gps.html, un solo file da aprire nel browser."""
import re, pathlib
d = pathlib.Path(__file__).parent
s = (d/'index.html').read_text()
s = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>\n' + (d/m[1]).read_text().replace('</script', '<\\/script') + '\n</script>', s)
(d/'planetario-gps.html').write_text(s)
