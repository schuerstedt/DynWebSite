from fastapi.testclient import TestClient
from server.app import app, store

client = TestClient(app)

def test_list_seeded():
    r = client.get('/api/cards')
    assert r.status_code == 200
    data = r.json()
    assert len(data) >= 3

def test_create_get_patch_delete():
    r = client.post('/api/cards', json={"title":"New","w":3,"h":5,"mode":"html","html":"<b>x</b>"})
    assert r.status_code == 200
    card = r.json()
    cid = card["id"]

    r = client.get(f'/api/cards/{cid}')
    assert r.status_code == 200
    assert r.json()["title"] == "New"

    r = client.patch(f'/api/cards/{cid}', json={"w":10,"h":0})  # clamps
    assert r.status_code == 200
    body = r.json()
    assert body["w"] == 4 and body["h"] == 1

    r = client.post(f'/api/cards/{cid}/resize', json={"w":2,"h":6})
    assert r.json()["h"] == 6

    r = client.post(f'/api/cards/{cid}/move', json={"to":1})
    assert r.status_code == 200
    assert "order" in r.json()

    r = client.post(f'/api/cards/{cid}/summarize')
    assert r.status_code == 200
    assert "summary" in r.json()

    r = client.delete(f'/api/cards/{cid}')
    assert r.status_code == 200
    assert r.json()["ok"] is True

def test_swap_and_zoom():
    cards = client.get('/api/cards').json()
    a, b = cards[0]["id"], cards[1]["id"]
    r = client.post('/api/cards/swap', json={"a": a, "b": b})
    assert r.status_code == 200
    r = client.post(f'/api/cards/{a}/zoom', json={"zoom": 1.5})
    assert r.status_code == 200
    assert r.json()["zoom"] == 1.5
