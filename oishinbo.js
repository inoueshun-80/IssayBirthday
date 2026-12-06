// ★ ①で確認したWorkerのURLに書き換える
const API_URL = 'https://oishinbo-api.inoueshun6.workers.dev/api/shops';

const colors = { 料理: '#b5532f', 和菓子: '#c2577a', その他: '#4d7a8c' };

// ===== 地図 =====
const map = L.map('map', {
  minZoom: 10,
  maxBounds: [
    [34.85, 135.45],
    [35.4, 136.0],
  ],
  maxBoundsViscosity: 0.8,
}).setView([35.0116, 135.7681], 13);

L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {
  attribution:
    '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">地理院タイル</a>',
  maxZoom: 18,
}).addTo(map);

// ===== データ =====
let shops = [];
let markers = []; // shopsと同じ順番。座標がない店は null
let currentFilter = 'all';

// 画面に出す文字を安全にする（記号を無効化）
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  );

// DBの1行 → サイトで使う形に変換
function toShop(row) {
  const title =
    row.episode_name && row.episode_name !== '話数未確認'
      ? `「${row.episode_name}」`
      : '';
  return {
    name: row.restaurantname,
    category: row.category || 'その他',
    location: row.location || '',
    episode: `${row.volume_episode || ''}${title}`,
    dish: row.dish || '',
    description: row.description || '',
    lat: row.lat,
    lng: row.lng,
  };
}

// ===== ピン =====
function addMarkers() {
  markers = shops.map((shop) => {
    if (shop.lat == null || shop.lng == null) return null;

    const marker = L.circleMarker([shop.lat, shop.lng], {
      radius: 9,
      color: '#ffffff',
      weight: 2,
      fillColor: colors[shop.category] || '#333333',
      fillOpacity: 1,
    }).addTo(map);

    marker.bindPopup(`
      <b>${esc(shop.name)}</b><br>
      ${esc(shop.episode)}<br>
      <strong>${esc(shop.dish)}</strong><br>
      ${esc(shop.description)}
    `);
    return marker;
  });
}

// ===== 一覧 =====
function renderList(filter = 'all', keyword = '') {
  const list = document.getElementById('shop-list');
  list.innerHTML = '';

  shops.forEach((shop, index) => {
    const matchFilter = filter === 'all' || shop.category === filter;
    const text = `${shop.name} ${shop.location} ${shop.episode} ${shop.dish}`;
    const matchSearch = text.toLowerCase().includes(keyword.toLowerCase());
    if (!matchFilter || !matchSearch) return;

    const card = document.createElement('div');
    card.className = 'shop-card';
    card.innerHTML = `
      <span class="tag">${esc(shop.category)}</span>
      <h3>${esc(shop.name)}</h3>
      <p>${esc(shop.episode)}</p>
      <p>${esc(shop.dish)}${shop.location ? ' ・ ' + esc(shop.location) : ''}</p>
    `;

    card.addEventListener('click', () => {
      const marker = markers[index];
      if (!marker) return; // 座標がない店は地図に出ない
      map.setView([shop.lat, shop.lng], 16);
      marker.openPopup();
    });

    list.appendChild(card);
  });
}

// ===== 操作 =====
document.querySelectorAll('.filters button').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelector('.filters .active').classList.remove('active');
    button.classList.add('active');
    currentFilter = button.dataset.filter;
    renderList(currentFilter, document.getElementById('search').value);
  });
});

document.getElementById('search').addEventListener('input', (event) => {
  renderList(currentFilter, event.target.value);
});

// ===== DBから読み込む =====
async function loadShops() {
  const list = document.getElementById('shop-list');
  list.innerHTML = '<p>読み込み中...</p>';

  try {
    const res = await fetch(API_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();

    shops = rows.map(toShop);
    addMarkers();
    renderList(currentFilter, document.getElementById('search').value);
  } catch (err) {
    console.error(err);
    list.innerHTML =
      '<p>データを読み込めませんでした。時間をおいて、もう一度お試しください。</p>';
  }
}

loadShops();
