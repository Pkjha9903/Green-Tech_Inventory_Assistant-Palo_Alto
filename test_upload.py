import requests
with open('dummy.jpg', 'wb') as f:
    f.write(b'fake image data')
files = {'file': ('dummy.jpg', open('dummy.jpg', 'rb'), 'image/jpeg')}
try:
    resp = requests.post('http://localhost:8000/api/ai/analyze-image', files=files)
    print(f'STATUS: {resp.status_code}')
    print(f'BODY: {resp.text}')
except Exception as e:
    print(f'ERROR: {e}')
