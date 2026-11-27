import os,sys
import os; D=os.path.dirname(os.path.abspath(__file__))+'/'; OG=D+'../design-system/ocean-glass/'
css=open(OG+'tokens.css').read()+open(OG+'components/bundle.css').read()+open(D+'admin.css').read()
order=['core','shell','data','p1','p2','p3','p4','p5','sys','fa']
js='\n'.join(open(D+f+'.js').read() for f in order if os.path.exists(D+f+'.js'))
js+="\nrender();\n"
html=f'''<!DOCTYPE html>
<html lang="en" data-theme="dark" dir="ltr">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mehran Planner · Platform Admin</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Sora:wght@500;600;700&family=JetBrains+Mono:wght@400;500&family=IBM+Plex+Sans+Arabic:wght@400;500;600&family=Vazirmatn:wght@400;500;600;700&display=swap">
<style>{css}</style>
</head>
<body>
<div id="root"></div><div id="ov"></div><div id="toasts" class="toasts" aria-live="polite"></div>
<script>{js}</script>
</body>
</html>'''
open(D+'../prototype/index.html','w').write(html); print(len(html))
