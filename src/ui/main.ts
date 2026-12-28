const app = document.querySelector('#app');
if (!app) throw new Error('#app が見つかりません');

const heading = document.createElement('h1');
heading.textContent = 'ドット絵パーティゲーム（準備中）';
app.append(heading);
