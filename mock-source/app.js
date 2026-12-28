(() => {
  'use strict';
  const app = document.getElementById('app');
  const steps = ['inheritance', 'building', 'usage', 'heirs', 'ownership'];
  const labels = ['相続状況', '建物', '活用希望', '相続人', '名義'];
  const questions = [
    'ご家族の相続の手続きは、いまどの段階ですか？',
    '建物の状態について教えてください',
    'この空き家を、今後どのように活用したいですか？',
    '相続人は、ほかにいますか',
    '家の名義は、いま誰になっていますか'
  ];
  const choices = [['手続きは終わっている', '手続きの途中', 'これから行う', 'わからない'],
    ['そのまま使えそう', '修繕が必要', '建物の状態を確認していない', 'わからない'],
    ['売却したい', '貸し出したい', '自分や家族で使いたい', 'まだ決めていない'],
    ['自分だけ', 'ほかにいる', 'わからない'],
    ['亡くなった方のまま', '自分（相続人）に変えた', 'わからない']];
  const answers = {};
  const applicant = { name: '山田 花子', kana: '', postalCode: '', address: '〇〇市 △△町 1-2-3', phone: '090-0000-0000' };
  // The mock starts with an existing applicant for the login flow.
  let profileRegistered = Boolean(applicant.name);
  const deletedEmails = new Set();
  const emailKey = value => value.trim().toLowerCase();
  let accountEmail = '';
  const applicantFields = [
    { key: 'name', label: '氏名' },
    { key: 'kana', label: 'フリガナ' },
    { key: 'address', label: '現住所' },
    { key: 'phone', label: '電話番号', rule: 'phone' },
    { key: 'postalCode', label: '郵便番号', rule: 'postalCode', optional: true }
  ];
  const touchRecord = record => { if (record) record.updatedAt = new Date().toISOString(); };
  function lineIcon(kind, size = 24) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', size); svg.setAttribute('height', size); svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '2'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round'); svg.setAttribute('aria-hidden', 'true');
    if (kind === 'person' || kind === 'info') { const circle = document.createElementNS(svg.namespaceURI, 'circle'); circle.setAttribute('cx', '12'); circle.setAttribute('cy', kind === 'person' ? '8' : '12'); circle.setAttribute('r', kind === 'person' ? '3.5' : '9'); svg.append(circle); }
    const paths = {
      home: ['M3 11 L12 3 L21 11', 'M5 9.5 V20 H19 V9.5', 'M9 14 H15', 'M9 17 H13'],
      chat: ['M4 5 H20 V16 H11 L7 20 V16 H4 Z', 'M8.5 10.5 H8.51', 'M12 10.5 H12.01', 'M15.5 10.5 H15.51'],
      person: ['M5 20 C6 15 18 15 19 20'], dots: ['M5 12 H5.01', 'M12 12 H12.01', 'M19 12 H19.01'],
      check: ['M5 12 L10 17 L19 7'], spinner: ['M12 3a9 9 0 1 1-9 9'],
      plus: ['M12 5v14M5 12h14'], back: ['M15 5 L8 12 L15 19'], chevron: ['M9 5 L16 12 L9 19'], info: ['M12 11v6M12 7h.01']
    };
    (paths[kind] || paths.chevron).forEach(d => { const path = document.createElementNS(svg.namespaceURI, 'path'); path.setAttribute('d', d); svg.append(path); });
    return svg;
  }
  function closePropertyMenus() {
    app.querySelectorAll('.property-menu').forEach(menu => { menu.hidden = true; });
    app.querySelectorAll('.property-menu-toggle').forEach(button => button.setAttribute('aria-expanded', 'false'));
  }
  const usageTypes = { '売却したい': '売却', '貸し出したい': '賃貸', '自分や家族で使いたい': '自己使用', 'まだ決めていない': '未定' };
  function concerns(value) {
    const items = [];
    if (value.inheritance === 'わからない') items.push({ text: '名義が亡くなった方のままかもしれません（相続の手続きが『わからない』と回答）', step: 'inheritance' });
    if (['建物の状態を確認していない', 'わからない'].includes(value.building)) items.push({ text: '建物の状態が確認できていません', step: 'building' });
    if (value.heirs === 'ほかにいる') items.push({ text: 'ほかの相続人がいます。遺産分割協議書を確認してください', step: 'heirs' });
    return items;
  }
  function saveApplicant() {
    app.querySelectorAll('.account-field input').forEach(input => {
      applicant[input.name] = input.value;
    });
    profileRegistered = true;
    records.forEach(touchRecord);
  }
  const makeRecord = (id, name) => ({ id, name, updatedAt: new Date().toISOString(), completed: false, applicationCreated: false, propertyCreated: false, drafts: {}, generated: [], shared: { availableFrom: '2027年3月ごろ', note: '築40年の木造住宅です。いまは誰も住んでいなくて、荷物が少し残っています。' }, info: ['', '売却', '相続人'], answers: {}, fields: new Map() });
  const records = [];
  let activeRecord = null;
  let nextRecordId = 1;
  const workingRecord = () => activeRecord || detachedRecord;
  let detachedRecord = makeRecord('empty', '');
  const fieldsByRoute = new Map();
  const documentReadings = new Map([
    ['登記事項証明書', 'とうきじこうしょうめいしょ'],
    ['遺産分割協議書', 'いさんぶんかつきょうぎしょ'],
    ['固定資産税', 'こていしさんぜい'],
    ['戸籍謄本', 'こせきとうほん']
  ]);
  const documentTerms = new RegExp('(' + [...documentReadings.keys()].join('|') + ')', 'g');
  function appendDocumentText(parent, text) {
    for (const part of text.split(documentTerms)) {
      const reading = documentReadings.get(part);
      if (!reading) {
        if (part) parent.append(part);
        continue;
      }
      const ruby = document.createElement('ruby');
      ruby.className = 'document-term';
      const rt = document.createElement('rt');
      rt.textContent = reading;
      ruby.append(part, rt);
      parent.append(ruby);
    }
  }

  const documentExplanations = [
    { name: '空き家バンク登録申込書', reason: '空き家バンクへの登録を申し込む書類です', why: '空き家バンクへの登録は、この申込書を市に出すところから始まります', rule: '市の空き家バンク実施要綱' },
    { name: '物件情報シート', reason: '市が空き家を紹介できるように、家のことを書いて伝える書類です', why: '申込書と一緒に出す、物件の詳しい情報です。載った情報が、そのまま市のホームページなどで公開されます', rule: '市の空き家バンク実施要綱' },
    { name: '登記事項証明書', reason: '家の持ち主が誰か分かる、法務局の書類です', why: '家と土地の名義が誰かを、国の記録で確かめます。名義が亡くなった方のままだと、登録できない市が多いです', rule: '不動産登記法（相続登記は2024年4月から義務です）' },
    { name: '固定資産税の証明', reason: '納めていない税金がないか確かめる書類です', why: '固定資産税を滞納していると、登録できない市が多いため、その確認に使います', rule: '市の空き家バンク実施要綱' },
    { name: '本人確認書類', reason: '申し込む人が本人かどうかを確かめる書類です', why: 'なりすましを防ぐため、申込者が本人であることを確かめます', rule: '市の空き家バンク実施要綱' },
    { name: '公図・測量図', reason: '土地の場所と形が分かる図です', why: '土地のおおよその位置と形が分かる地図です。隣の土地との境を確かめるもとになります', rule: '不動産登記法' },
    { name: '相続の確認書類', reason: '亡くなった方との関係と、家を登録できる人かどうかを確かめる書類です', why: '亡くなった方と相続人の関係をたどり、登録する権利があるか確かめます。相続人が複数いる場合は、全員の同意が必要になることがあります', rule: '民法（相続）' },
    { name: '遺産分割協議書', reason: '相続人みんなで、誰が家をもらうか決めた書類です', why: 'ほかの相続人との話し合いの結果を、全員の合意として残すためです。名義の変更（相続登記）の手続きにも使います', rule: '民法（遺産分割）' }
  ];
  const onlineClaimUrl = 'https://www.touki-kyoutaku-online.moj.go.jp/';
  const onlineClaimSteps = (certificateStep, numberCaption) => [
    {
      text: '公式トップの「かんたん登記・供託申請」を開き、STEP1「利用場面選択」で「登記事項証明書や地図・図面証明書を請求したい」の「この手続を選択」を押す。最初に準備確認の画面が出たら、右上の×か『閉じる』で閉じてください。証明書の請求だけなら電子証明書の準備はいりません',
      figures: [
        { file: 'guide-purpose-choice.png', caption: '図：利用場面の選択（「登記事項証明書／地図・図面証明書の交付請求」を選ぶところ）' },
        { file: 'guide-purpose-certificate.png', caption: '図：不動産の証明書請求（「この手続を選択」を押すところ）' }
      ]
    },
    {
      text: 'STEP2「事前準備」を確認して「進む（申請情報入力）」を押す。ログイン画面が出るので、申請者IDとパスワードでログインする。IDがない人は「申請者情報登録」から登録する（名前・住所・メールアドレス。申請者IDとパスワードは自分で決める。メールで届く認証は30分以内に行う）。',
      figures: [
        { file: 'guide-preparation.png', caption: '図：STEP2 事前準備（「進む」を押すところ）' },
        { file: 'guide-login.png', caption: '図：ログイン画面（申請者IDとパスワードを入れるところ）' },
        { file: 'guide-online-1.png', caption: '図：申請システムのトップページ（「申請者情報登録」の場所）' }
      ]
    },
    {
      text: 'STEP3「申請情報入力」で請求者氏名を入れ、「請求する証明書を入力する」ボタンを押す。',
      figure: { file: 'guide-online-input.png', caption: '図：申請情報入力（『請求する証明書を入力する』を押すところ）' }
    },
    {
      text: '開いた画面で不動産の指定方法を選ぶ。「物件情報をオンラインで検索して入力する（推奨）」か「物件情報を直接入力する」。' + certificateStep,
      figure: { file: 'guide-online-2.png', caption: '図：請求の入力画面（' + numberCaption + 'を入れるところ）' }
    },
    { text: '受け取り方法で「郵送」を選び、受取人の郵便番号・住所・氏名を入れて、請求を送信する' },
    { text: '受付後、「処理状況の確認」で納付情報を開き、収納機関番号・納付番号・確認番号を使って、ネットバンキングまたはペイジー対応ATMから手数料を支払う。支払いには期限があり、過ぎると請求が取り消されるので早めに支払う' },
    { text: '納付後、証明書が郵送で届く（発送は翌日になることがある）' }
  ];
  const documentGuides = new Map([
    ['document-guide', { requestInfo: 'property', name: '登記事項証明書', index: 0, received: '名義が誰になっているかを見てください。亡くなった方の名前のままなら、名義の手続き（相続登記）が必要です', where: '法務局の窓口、またはオンライン', steps: ['請求する', '受け取る', '手元にそろったら、下の「取得した」を押す'], needed: 'この家の土地と建物の登記事項証明書', neededNote: '住所だけでは請求できないことがあります。土地の地番・建物の家屋番号が必要です（分からなければ法務局で調べられます）。オンラインの登録には、受け取れるメールアドレスも必要です。', methods: ['オンラインで請求する（郵送で届きます）', '法務局の窓口で請求する'], official: onlineClaimUrl, fee: 'オンライン請求・郵送受取で1通520円です（窓口受取は490円、窓口請求は600円）',
      note: '証明書の請求だけなら、マイナンバーカードや電子証明書はいりません。サイトの『初めての方へ』で電子証明書の準備が案内されますが、それは登記申請をする人のためのものです。',
      onlineSteps: onlineClaimSteps('直接入力の場合は、土地は所在と地番、建物は所在と家屋番号を入力する。管轄登記所は「登記所を選択する」から選ぶ。証明書の種類は「登記事項証明書」、請求の対象は「全部事項」を選ぶ', '地番・家屋番号'),
      onlineHours: '使える時間は、平日は午前8時30分から午後11時まで、休日は午前8時30分から午後6時までです（12月29日から1月3日を除く）' }],
    ['document-guide/tax', { requestInfo: 'property', name: '固定資産税の証明', index: 1, received: '物件の住所と、滞納の表示がないか見てください', where: '市役所の窓口',
      supplies: [['id-card', '本人確認書類'], ['people', '相続関係が分かる戸籍'], ['pen', '委任状（代理の場合）']],
      cardSteps: [
        ['building', '窓口で請求する', '市役所の税務担当窓口で請求します'],
        ['document', '証明書を受け取る', 'この物件の固定資産税の証明を受け取ります']
      ]
    }],
    ['document-guide/identity', { name: '本人確認書類', index: 2, received: 'コピーが読み取れる明るさか見てください', where: '市役所の窓口、またはコンビニ交付（マイナンバーカードがある場合）',
      supplies: [['id-card', '申請者の免許証やマイナンバーカード']],
      cardSteps: [
        ['id-card', '本人確認書類を用意する', '再発行は発行元の窓口に確認します'],
        ['print', 'コピーを取る', '文字が読み取れる明るさでコピーします']
      ]
    }],
    ['document-guide/map', { requestInfo: 'property', name: '公図・測量図', index: 3, received: '物件の場所と形が合っているか見てください', where: '法務局の窓口、またはオンライン', steps: ['請求する', '受け取る', '手元にそろったら、下の「取得した」を押す'], needed: 'この物件の公図・測量図', neededNote: '土地の地番が必要です（分からなければ法務局で調べられます）。オンラインの登録には、受け取れるメールアドレスも必要です。', methods: ['オンラインで請求する（郵送で届きます）', '法務局の窓口で請求する'], official: onlineClaimUrl, fee: '手数料の目安：オンライン請求・郵送は1件470円',
      note: '測量図は、土地によっては無い場合があります。見つからないときは、提出先の自治体に相談してください',
      conditions: '公図は土地の位置関係を見るための参考図です。正確な境界や面積を示すものではありません',
      onlineSteps: onlineClaimSteps('直接入力の場合は、土地の所在と地番を入力する。管轄登記所は「登記所を選択する」から選ぶ。証明書の種類で「地図・図面証明書」を選ぶ', '地番'),
      onlineHours: '使える時間は、平日は午前8時30分から午後11時まで、休日は午前8時30分から午後6時までです（12月29日から1月3日を除く）' }],
    ['document-guide/inheritance', { requestInfo: 'applicant', name: '相続の確認書類', index: 4, received: '亡くなった方から相続人までのつながりが、途切れていないか見てください', where: '市役所の窓口（戸籍の請求）',
      supplies: [['id-card', '請求する方の本人確認書類（免許証など）']],
      cardSteps: [
        ['building', '戸籍を請求する', '市役所の戸籍担当窓口で請求します'],
        ['document', '亡くなった方の戸籍を取る', '出生から死亡までの戸籍をそろえます'],
        ['people', '相続人の戸籍を取る', '相続人全員の現在の戸籍をそろえます']
      ], note: '2024年3月からは、本籍地でなくても最寄りの市役所で取れます（広域交付）', conditions: '広域交付には請求できる人・戸籍の範囲に条件があります。別戸籍の兄弟姉妹などは対象外のため、窓口で確認してください。'
    }]
  ]);
  documentGuides.set('document-guide/division', { name: '遺産分割協議書', index: 5, where: '相続人全員で話し合って作ります（作り方が分からなければ司法書士に相談します）',
    supplies: [
      ['stamp', '相続人全員の実印'], ['document', '相続人全員の印鑑証明書'],
      ['people', '相続人が分かる戸籍などの資料'], ['document', '手元にある相続の書類']
    ],
    cardSteps: [
      ['document', '手元の協議書を確認する', 'あれば相続人全員の署名と実印を確認します'],
      ['pen', 'なければ協議書を作る', '相続人全員で話し合い、内容を書面にします']
    ],
    received: '相続人全員の署名と実印があり、話し合いの内容と合っているか確認してください' });
  let currentRoute = '';
  const motionTimers = new Set(), motionFinishes = new Set();
  let enteringHome = false, acquiredFeedback = null;
  const reducedMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const motionLater = (callback, delay) => {
    const id = setTimeout(() => { motionTimers.delete(id); callback(); }, delay);
    motionTimers.add(id); return id;
  };
  window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', event => {
    if (event.matches) [...motionFinishes].forEach(finish => finish());
  });
  function submitWithFeedback(button, delay, label, action) {
    if (button.disabled) return;
    if (reducedMotion()) { action(); return; }
    button.disabled = true; button.classList.add('is-loading'); button.setAttribute('aria-busy', 'true'); button.setAttribute('aria-live', 'polite');
    const spinner = lineIcon('spinner', 18); spinner.classList.add('button-spinner');
    button.replaceChildren(spinner, document.createTextNode(label));
    const origin = currentRoute;
    app.querySelectorAll('input, textarea').forEach(input => { input.disabled = true; });
    let finished = false;
    const finish = () => {
      if (finished) return; finished = true; motionFinishes.delete(finish);
      if (button.isConnected && currentRoute === origin) action();
    };
    motionFinishes.add(finish); motionLater(finish, delay);
  }
  function completionMark(preparation = false, animated = true) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', preparation ? '0 0 72 72' : '0 0 96 96'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', '完了'); svg.classList.add('completion-mark');
    const circle = document.createElementNS(svg.namespaceURI, 'circle'); circle.setAttribute('cx', preparation ? '36' : '48'); circle.setAttribute('cy', preparation ? '36' : '48'); circle.setAttribute('r', preparation ? '33' : '42'); circle.setAttribute('pathLength', '1'); circle.classList.add('completion-disc');
    const check = document.createElementNS(svg.namespaceURI, 'path'); check.setAttribute('d', preparation ? 'M21 37 L31 47 L51 26' : 'M30 50 L44 64 L68 34'); check.setAttribute('pathLength', '1'); check.classList.add('completion-check'); svg.append(circle, check);
    if (preparation) { svg.classList.add('preparation-mark'); svg.setAttribute('width', '40'); svg.setAttribute('height', '40'); svg.setAttribute('aria-label', '準備完了'); }
    if (!animated) svg.classList.add('is-static');
    return svg;
  }
  function renderDocumentGeneration(onComplete) {
    const screen = document.createElement('section');
    screen.className = 'screen standard-screen screen--generating';
    const body = document.createElement('div');
    body.className = 'screen-content';
    screen.append(body);
    app.replaceChildren(screen);
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
    renderProcessingSteps(body, {
      heading: '書類を作成しています',
      verified: '入力内容の確認',
      processing: '書類を作成中',
      done: '書類を作成しました'
    }, onComplete);
  }
  function renderProcessingSteps(body, messages, onComplete) {
    const check = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 17l6 6L25 9" pathLength="1"/></svg>';
    body.innerHTML = `
      <h1 class="detail-title">${messages.heading}</h1>
      <ol class="generation-steps" aria-live="polite">
        <li class="is-finished"><span class="generation-mark" aria-label="完了">${check}</span>${messages.verified}</li>
        <li aria-current="step"><span class="generation-mark"></span>${messages.processing}</li>
        <li class="is-pending"><span class="generation-mark"></span>完了</li>
      </ol>`;
    const processing = body.querySelector('[aria-current="step"]');
    const complete = body.querySelector('.is-pending');
    const markFinished = row => {
      row.removeAttribute('aria-current');
      row.classList.add('is-finished');
      row.firstElementChild.innerHTML = check;
      row.firstElementChild.setAttribute('aria-label', '完了');
    };
    const finish = () => {
      if (!motionFinishes.delete(finish) || !body.isConnected) return;
      onComplete();
    };
    motionLater(() => {
      motionFinishes.add(finish);
      markFinished(processing);
      processing.lastChild.textContent = messages.done;
      complete.classList.remove('is-pending');
      complete.setAttribute('aria-current', 'step');
      if (reducedMotion()) {
        markFinished(complete);
        motionLater(finish, 600);
        return;
      }
      processing.addEventListener('animationend', event => {
        if (event.animationName !== 'generation-line') return;
        markFinished(complete);
        complete.querySelector('path').addEventListener('animationend', finish, { once: true });
      });
      // Keep the flow moving if the browser suppresses animation events.
      motionLater(finish, 1900);
    }, 1500);
  }
  let showMypageSaved = false;
  let hearingEdit = null;

  const normalize = text => text.replace(/\s+/g, '').trim();
  const controls = () => Array.from(app.querySelectorAll('button, a'));
  function go(route) {
    if (location.hash.slice(1) === route) return;
    location.hash = route;
  }
  function startProperty() {
    go('property-register');
  }
  function configurePropertyPhoto(form, photo) {
    const input = form.querySelector('input[type="file"]');
    const preview = form.querySelector('.property-thumbnail');
    const select = form.querySelector('.photo-select');
    const remove = form.querySelector('.photo-remove');
    const submit = form.querySelector('[type="submit"]');
    const addLabel = select.textContent;
    const showPhoto = src => {
      if (src) preview.src = src;
      else preview.removeAttribute('src');
      preview.hidden = remove.hidden = !src;
      select.textContent = src ? '変更' : addLabel;
    };
    showPhoto(photo);
    select.addEventListener('click', () => input.click());
    remove.addEventListener('click', () => {
      showPhoto(null);
      select.focus();
    });
    input.addEventListener('change', () => {
      const file = input.files[0];
      input.value = '';
      if (!file || !file.type.startsWith('image/')) return;
      const reader = new FileReader();
      select.disabled = remove.disabled = submit.disabled = true;
      reader.addEventListener('load', () => showPhoto(reader.result));
      reader.addEventListener('loadend', () => {
        select.disabled = remove.disabled = submit.disabled = false;
      });
      reader.readAsDataURL(file);
    });
  }
  function configurePropertyEdit(record) {
    const form = app.querySelector('form');
    const back = app.querySelector('.property-back');
    back.href = '#property';
    back.textContent = '物件詳細';
    form.querySelector('h1').textContent = '物件情報編集';
    form.querySelector('[type="submit"]').textContent = '保存する';
    const note = form.querySelector('.registration-intro p');
    if (record.confirmedAnswers) {
      note.textContent = '回答が確定しているため、記入済みの項目は変更できません。未記入の項目は入力できます';
    } else {
      note.remove();
    }
    const values = { ...record.details, propertyName: record.name, city: record.city, address: record.address };
    form.querySelectorAll('[name]').forEach(field => {
      field.value = values[field.name] ?? '';
      field.disabled = Boolean(record.confirmedAnswers && field.name !== 'propertyName' && field.value.trim());
    });
    configurePropertyPhoto(form, record.photo);
  }
  function saveProperty(form, record) {
    const values = Array.from(new FormData(form), ([key, value]) => [key, value.trim()]);
    // FormData omits disabled fields. Keep their saved values.
    const { propertyName, city = record?.city, address = record?.address, ...details } = Object.fromEntries(values);
    const item = record || makeRecord('new-' + nextRecordId++, propertyName);
    item.name = propertyName;
    item.photo = form.querySelector('.property-thumbnail').getAttribute('src');
    item.city = city;
    item.address = address;
    item.info[0] = city === 'その他の自治体' || address.startsWith(city) ? address : city + ' ' + address;
    item.details = { ...item.details, ...details };
    if (record) {
      touchRecord(record);
    } else {
      records.push(item);
      selectRecord(item);
    }
    go('property');
  }
  function routeControl(text, route) {
    const el = controls().find(node => normalize(node.textContent) === normalize(text));
    if (!el) throw new Error(`Missing control: ${currentRoute}: ${text}`);
    el.dataset.route = route;
    if (el.tagName === 'A') el.href = '#' + route;
    return el;
  }
  function rememberFields() {
    if (!currentRoute || ['profile', 'mypage-edit', 'properties', 'property-register', 'property-edit', 'create-document', 'property-info', 'documents'].includes(currentRoute)) return;
    fieldsByRoute.set(currentRoute, Array.from(app.querySelectorAll('input, textarea, select')).map(el => ({ value: el.value, checked: el.checked })));
  }
  function restoreFields() {
    const values = fieldsByRoute.get(currentRoute);
    if (!values) return;
    app.querySelectorAll('input, textarea, select').forEach((el, i) => {
      if (!values[i]) return;
      el.value = values[i].value;
      if (el.type === 'checkbox') el.checked = values[i].checked;
    });
  }
  const optionalDocumentFields = new Set([
    '特記事項', '希望価格', '賃料', '駐車場の台数', 'その他連絡先', '周辺施設', '最寄りの駅・バス停',
    '水道', '下水', 'ガス', '風呂'
  ]);
  function configureFormValidation(base) {
    const screen = app.firstElementChild, inputs = [...screen.querySelectorAll('input')], fields = [];
    let isProceed = () => false;
    const add = (el, label, required = false, rule = '') => {
      if (!el) return;
      el.required = required; el.setAttribute('aria-required', String(required));
      const error = document.createElement('p'); error.className = 'validation-error'; error.hidden = true;
      error.id = 'validation-' + fields.length; error.setAttribute('aria-live', 'polite');
      (el.closest('.property-input-unit, .parking-count') || el).after(error);
      el.setAttribute('aria-describedby', [el.getAttribute('aria-describedby'), error.id].filter(Boolean).join(' '));
      fields.push({ el, label, required, rule, error });
    };
    if (['profile', 'mypage-edit'].includes(base)) {
      applicantFields.forEach(({ key, label, rule, optional }) => {
        add(screen.querySelector(`[name="${key}"]`), label, !optional, rule);
      });
      isProceed = target => target.matches('.applicant-save');
    } else if (['login', 'register'].includes(base)) {
      inputs[0].type = 'email'; inputs[0].name = 'email'; inputs[0].inputMode = 'email'; add(inputs[0], 'メールアドレス', true, 'email');
      inputs[1].type = 'password'; inputs[1].name = 'password'; add(inputs[1], 'パスワード', true);
      if (base === 'register') {
        const confirmation = inputs[2];
        confirmation.type = 'password'; confirmation.name = 'passwordConfirm';
        add(confirmation, '確認用のパスワード', true, 'passwordConfirm');
      }
      isProceed = target => target.dataset.route === 'auth-callback';
    } else if (base === 'property-register') {
      screen.querySelectorAll('input[name], select').forEach(el => {
        add(el, el.labels[0].firstElementChild.textContent, el.required, el.dataset.rule);
      });
    } else if (base === 'create-document') {
      add(screen.querySelector('[name="availableFrom"]'), '利用可能時期', true); add(screen.querySelector('[name="note"]'), '特記事項');
      isProceed = target => target.dataset.route === 'preview';
    } else if (base === 'property-info') {
      [['year', '建築年', 'year'], ['area', '延床面積', 'digits'], ['landArea', '土地面積', 'digits'], ['layout', '間取り'], ['parkingCount', '駐車場の台数', 'digits'], ['transport', '最寄りの駅・バス停'], ['vacantSince', '空き家になった時期'], ['price', '希望価格', 'digits'], ['notes', '特記事項']].forEach(([name, label, rule]) => add(screen.querySelector('[name="' + name + '"]'), label, !optionalDocumentFields.has(label), rule));
      isProceed = target => target.dataset.route === 'property-preview';
    }
    if (!fields.length) return;
    const year = Number(new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', year: 'numeric' }).formatToParts(new Date()).find(part => part.type === 'year').value);
    let attempted = false;
    const messageFor = field => {
      const { el, label, required, rule } = field, value = el.value.trim();
      if (el.disabled || el.closest('[hidden]')) return '';
      // The property sheet allows incomplete drafts to be reviewed before generation.
      if (!value && base === 'property-info') return '';
      if (!value && required && base === 'create-document') return '入力してください';
      if (!value) return required ? label + 'を入力してください' : '';
      if (rule === 'postalCode' && !/^\d{3}-?\d{4}$/.test(value)) return '郵便番号は数字7桁で入力してください';
      if (rule === 'phone' && (!/^[0-9-]+$/.test(value) || !/^\d{10,11}$/.test(value.replace(/-/g, '')))) return '電話番号は、数字で 10〜11 桁で入力してください';
      if (rule === 'email' && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || el.validity.typeMismatch)) return 'メールアドレスは、name@example.com の形で入力してください';
      if (rule === 'email' && base === 'login' && attempted && deletedEmails.has(emailKey(value))) {
        return 'アカウントが見つかりません。新規登録してください';
      }
      if (rule === 'year' && (!/^\d{4}$/.test(value) || Number(value) < 1900 || Number(value) > year)) return '建築年は、1900〜' + year + '年の4桁の数字で入力してください';
      if (rule === 'digits' && !/^\d+$/.test(value)) return label + 'は、半角の数字だけで入力してください';
      if (rule === 'passwordConfirm' && el.value !== inputs[1].value) return '確認用のパスワードは、上と同じものを入力してください';
      return '';
    };
    const touched = new Set(fields.filter(field => field.el.value.trim()).map(field => field.el));
    const validate = (focus = false) => {
      const invalid = [];
      fields.forEach(field => {
        const message = messageFor(field), show = Boolean(message && (attempted || touched.has(field.el)));
        field.error.textContent = show ? message : ''; field.error.hidden = !show;
        field.el.setAttribute('aria-invalid', String(show)); field.el.setCustomValidity(message);
        if (message) invalid.push(field.el);
      });
      if (focus && invalid.length) { invalid[0].scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' }); invalid[0].focus({ preventScroll: true }); }
      return invalid.length === 0;
    };
    fields.forEach(({ el }) => {
      ['input', 'blur'].forEach(type => el.addEventListener(type, () => { touched.add(el); validate(); }));
    });
    if (base === 'property-register') {
      screen.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        attempted = true;
        if (validate(true)) saveProperty(event.currentTarget, currentRoute === 'property-edit' ? workingRecord() : null);
      });
    }
    screen.addEventListener('change', () => validate());
    screen.addEventListener('click', event => {
      const target = event.target.closest('button, a');
      if (target && isProceed(target)) {
        attempted = true;
        if (!validate(true)) { event.preventDefault(); event.stopImmediatePropagation(); }
      }
    }, true);
    validate();
  }
  function renderHearing(step) {
    const returnRoute = hearingEdit?.returnRoute;
    const editingResult = returnRoute === 'result';
    const screen = app.firstElementChild;
    const body = screen.querySelector('.screen-content');
    body.replaceChildren();
    const compactProgress = document.createElement('div');
    compactProgress.className = 'hearing-compact-progress';
    const bar = document.createElement('progress');
    bar.max = steps.length;
    bar.value = step + 1;
    const caption = document.createElement('span');
    caption.id = 'hearing-progress-caption';
    caption.textContent = `質問 ${bar.value}/${bar.max} ・ ${labels[step]}`;
    bar.setAttribute('aria-labelledby', caption.id);
    compactProgress.append(bar, caption);
    const heading = document.createElement('h1');
    heading.className = 'question-title';
    heading.textContent = questions[step];
    body.append(compactProgress, heading);
    const explanation = steps[step] === 'inheritance' ? '相続の手続き＝亡くなった方から名義を引き継ぐ手続きのことです'
      : steps[step] === 'ownership' ? '名義＝登記簿に書かれている、持ち主の名前のことです' : '';
    if (explanation) {
      const note = document.createElement('p'); note.className = 'field-explanation';
      note.textContent = explanation; body.append(note);
    }
    const options = document.createElement('div');
    options.className = 'answer-options';
    options.setAttribute('role', 'group');
    options.setAttribute('aria-label', labels[step]);
    choices[step].forEach(choice => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'answer-option';
      button.textContent = choice;
      button.setAttribute('aria-pressed', String(answers[steps[step]] === choice));
      button.addEventListener('click', () => {
        answers[steps[step]] = choice;
        options.querySelectorAll('button').forEach(el => el.setAttribute('aria-pressed', String(el === button)));
        next.disabled = false;
        if (editingResult) next.textContent = '結果に戻る';
      });
      options.append(button);
    });
    const note = document.createElement('p');
    note.className = 'question-note';
    note.textContent = '「わからない」「まだ決めていない」でも大丈夫です。あとで確認できます。';
    const actions = document.createElement('div');
    actions.className = 'question-actions';
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'primary-button';
    next.textContent = editingResult ? '結果に戻る' : '次へ';
    next.disabled = !answers[steps[step]];
    next.addEventListener('click', () => {
      if (editingResult) { go(returnRoute); return; }
      go(returnRoute || (step === steps.length - 1 ? 'hearing/confirm' : 'hearing/' + steps[step + 1]));
    });
    const back = document.createElement('a');
    back.className = 'back-link';
    back.textContent = editingResult ? '結果画面に戻る' : step === 0 ? '物件一覧に戻る' : 'ひとつ前の質問に戻る';
    back.href = '#' + (editingResult ? 'result' : step === 0 ? 'properties' : 'hearing/' + steps[step - 1]);
    actions.append(next, back);
    const savedNote = document.createElement('p');
    savedNote.className = 'hearing-save-note';
    savedNote.textContent = '答えた内容は保存されます';
    body.append(options, note, actions, savedNote);
  }

  function showDocumentExplanation(info, trigger) {
    const dialog = document.createElement('dialog'); dialog.className = 'document-explanation';
    const title = document.createElement('h2'); title.id = 'document-explanation-title'; appendDocumentText(title, info.name);
    const heading = document.createElement('h3'); heading.textContent = 'なぜ必要か';
    const why = document.createElement('p'); why.className = 'document-explanation-why'; why.textContent = info.why;
    const ruleLabel = document.createElement('h3'); ruleLabel.textContent = '決まり';
    const rule = document.createElement('p'); rule.className = 'document-explanation-rule'; rule.textContent = info.rule;
    const close = document.createElement('button'); close.type = 'button'; close.className = 'primary-button'; close.textContent = '閉じる';
    close.addEventListener('click', () => dialog.close());
    dialog.setAttribute('aria-labelledby', title.id);
    dialog.addEventListener('close', () => { dialog.remove(); if (trigger.isConnected) trigger.focus(); });
    dialog.append(title, heading, why, ruleLabel, rule, close); app.append(dialog); dialog.showModal(); close.focus();
  }
  function descriptionDraft(record) {
    const details = record.details || {}, sentences = [];
    const known = value => typeof value === 'string' && value.trim() && value.trim() !== 'わからない' ? value.trim() : '';
    const address = record.info[0];
    if (address) sentences.push(address + 'にある家です。');
    const structure = known(details.structure), floors = known(details.floors);
    if (structure) sentences.push(structure === 'その他' ? '構造は「その他」と回答しています。' : '構造は' + structure + 'です。');
    if (floors) sentences.push(floors === 'その他' ? '階数は「その他」と回答しています。' : floors + 'です。');
    const currentYear = Number(new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', year: 'numeric' }).formatToParts(new Date()).find(part => part.type === 'year').value);
    const year = Number(details.year);
    if (!details.yearUnknown && /^\d{4}$/.test(String(details.year || '').trim()) && year >= 1900 && year <= currentYear) {
      sentences.push(year + '年築で、築約' + (currentYear - year) + '年です。');
    }
    const vacantSince = known(details.vacantSince);
    if (vacantSince) sentences.push('空き家になった時期は' + vacantSince + 'です。');
    const repairs = { 'いらない': '補修は不要です。', '少し必要': '補修が少し必要です。', '大きく必要': '大きな補修が必要です。' };
    if (repairs[details.repair]) sentences.push(repairs[details.repair]);
    return sentences.join('');
  }
  function bindNote(record, field) {
    field.value = record.shared.note;
    field.addEventListener('input', () => {
      record.shared.note = field.value;
      record.shared.noteEdited = true;
    });
  }
  function selectRecord(record) {
    workingRecord().answers = { ...answers };
    workingRecord().fields = new Map(fieldsByRoute);
    activeRecord = record;
    fieldsByRoute.clear();
    record.fields.forEach((value, key) => fieldsByRoute.set(key, value));
    Object.keys(answers).forEach(key => delete answers[key]);
    Object.assign(answers, record.answers);
  }
  function clearCurrentProperty() {
    activeRecord = null;
    detachedRecord = makeRecord('empty', '');
    detachedRecord.shared = { availableFrom: '', note: '' };
    detachedRecord.info = ['', '', ''];
    fieldsByRoute.clear();
    Object.keys(answers).forEach(key => delete answers[key]);
  }

  function deleteAccount() {
    if (accountEmail) deletedEmails.add(accountEmail);
    accountEmail = '';
    profileRegistered = false;
    records.length = 0;
    clearCurrentProperty();
    applicantFields.forEach(({ key }) => { applicant[key] = ''; });
    hearingEdit = acquiredFeedback = null;
    showMypageSaved = enteringHome = false;
  }

  function confirmAccountDeletion(trigger) {
    const dialog = document.createElement('dialog');
    dialog.className = 'account-delete-dialog';
    dialog.setAttribute('aria-labelledby', 'account-delete-title');
    dialog.setAttribute('aria-describedby', 'account-delete-items account-delete-warning');
    dialog.innerHTML = `
      <h2 id="account-delete-title">アカウントを削除しますか</h2>
      <ul id="account-delete-items">
        <li>登録した物件</li>
        <li>ヒアリングの回答</li>
        <li>生成した書類</li>
        <li>下書き</li>
      </ul>
      <p id="account-delete-warning">削除すると元に戻せません</p>
      <div class="account-delete-actions">
        <button type="button" class="secondary-button" autofocus>キャンセル</button>
        <button type="button" class="danger-button">削除する</button>
      </div>`;
    const actions = dialog.querySelector('.account-delete-actions');
    const [cancel, remove] = actions.querySelectorAll('button');
    let deleting = false;
    cancel.addEventListener('click', () => dialog.close());
    dialog.addEventListener('cancel', event => {
      if (deleting) event.preventDefault();
    });
    dialog.addEventListener('click', event => {
      if (deleting || event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (!deleting && trigger.isConnected) trigger.focus({ preventScroll: true });
    });
    remove.addEventListener('click', () => {
      deleting = true;
      const spinner = lineIcon('spinner', 18);
      spinner.classList.add('button-spinner');
      actions.setAttribute('role', 'status');
      actions.replaceChildren(spinner, '削除しています');
      deleteAccount();
      motionLater(() => { dialog.close(); go('top'); }, 800);
    });
    app.append(dialog);
    dialog.showModal();
  }

  function confirmDeletion(record, wrapper, onDelete) {
    const dialog = document.createElement('dialog');
    const heading = document.createElement('h2');
    heading.textContent = 'この物件を削除しますか？';
    heading.id = 'delete-property-heading';
    dialog.setAttribute('aria-labelledby', heading.id);
    const text = document.createElement('p');
    text.textContent = record.name + 'を削除します。入力した情報や作った書類も削除されます。元に戻せません。';
    const remove = document.createElement('button');
    remove.className = 'primary-button danger-button'; remove.textContent = '削除する';
    const cancel = document.createElement('button');
    cancel.className = 'dialog-cancel back-link secondary-button'; cancel.textContent = 'キャンセル';
    cancel.addEventListener('click', () => dialog.close());
    remove.addEventListener('click', () => {
      records.splice(records.indexOf(record), 1);
      if (activeRecord === record) clearCurrentProperty();
      wrapper.remove();
      onDelete();
      dialog.close();
    });
    dialog.append(heading, text, remove, cancel);
    dialog.addEventListener('close', () => dialog.remove());
    app.append(dialog); dialog.showModal(); cancel.focus();
  }
  function renameProperty(record, trigger) {
    const dialog = document.createElement('dialog'); dialog.className = 'property-rename-dialog';
    const heading = document.createElement('h2'); heading.id = 'rename-property-heading'; heading.textContent = '物件の名前を変える';
    dialog.setAttribute('aria-labelledby', heading.id);
    const label = document.createElement('label'); label.className = 'info-field'; label.textContent = '物件名';
    const input = document.createElement('input'); input.className = 'address-field'; input.value = record.name; input.required = true; label.append(input);
    const save = document.createElement('button'); save.type = 'button'; save.className = 'primary-button'; save.textContent = '保存する';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'dialog-cancel secondary-button'; cancel.textContent = 'キャンセル';
    input.addEventListener('input', () => { save.disabled = !input.value.trim(); });
    save.addEventListener('click', () => {
      if (!input.value.trim()) return;
      record.name = input.value.trim(); touchRecord(record); dialog.close(); render();
    });
    cancel.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { dialog.remove(); if (trigger.isConnected) trigger.focus(); });
    dialog.append(heading, label, save, cancel); app.append(dialog); dialog.showModal(); input.focus();
  }
  function propertyMenuControls(record, onDelete) {
    const toggle = document.createElement('button'); toggle.className = 'property-menu-toggle'; toggle.append(lineIcon('dots'));
    toggle.setAttribute('aria-label', record.name + 'のメニュー'); toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-haspopup', 'menu'); toggle.disabled = !records.includes(record);
    const menu = document.createElement('div'); menu.className = 'property-menu'; menu.hidden = true; menu.setAttribute('role', 'menu'); menu.id = 'menu-' + record.id; toggle.setAttribute('aria-controls', menu.id);
    const rename = document.createElement('button'); rename.className = 'property-rename'; rename.textContent = '名前を変える'; rename.setAttribute('role', 'menuitem');
    const remove = document.createElement('button'); remove.className = 'property-delete'; remove.textContent = '削除する'; remove.setAttribute('role', 'menuitem');
    toggle.addEventListener('click', () => { const opening = menu.hidden; closePropertyMenus(); menu.hidden = !opening; toggle.setAttribute('aria-expanded', String(opening)); });
    rename.addEventListener('click', () => { closePropertyMenus(); renameProperty(record, toggle); });
    remove.addEventListener('click', () => { closePropertyMenus(); toggle.focus(); onDelete(); });
    menu.append(rename, remove); return { toggle, menu };
  }

  function checklist(record) {
    const total = record.answers.heirs === 'ほかにいる' ? 6 : 5;
    return Array.from({ length: total }, (_, index) => Boolean(record.acquired?.[index]));
  }
  function progressFor(record) {
    const completed = [record.applicationCreated, record.propertyCreated, ...checklist(record)];
    return { count: completed.filter(Boolean).length, total: completed.length, completed };
  }
  const hearingComplete = record => steps.every(key => record.answers[key]);
  function hearingAnswerRows(record) {
    return steps.map((key, index) => ({ label: labels[index], value: record.answers[key] || '未回答', route: 'hearing/' + key }));
  }
  function renderHearingConfirm(record, readOnly = false) {
    const body = app.querySelector('.screen-content'); body.replaceChildren();
    const heading = document.createElement('h1');
    if (readOnly) {
      const back = app.querySelector('.property-back');
      back.href = '#property'; back.textContent = '物件詳細';
      app.querySelector('.property-header').replaceChildren(back);
      const intro = document.createElement('div'); intro.className = 'registration-intro';
      heading.className = 'common-screen-title'; heading.textContent = '回答';
      const property = document.createElement('p'); property.textContent = record.name;
      intro.append(heading, property); body.append(intro);
    } else {
      heading.className = 'detail-title'; heading.textContent = 'ヒアリングの回答を確認'; body.append(heading);
    }
    const list = document.createElement('dl'); list.className = 'hearing-confirm-list'; body.append(list);
    const items = readOnly ? record.confirmedAnswers : hearingAnswerRows(record);
    items.forEach(item => {
      const row = document.createElement('div'); row.className = 'hearing-confirm-row';
      const name = document.createElement('dt'); name.textContent = item.label;
      const value = document.createElement('dd'); value.textContent = item.value;
      row.append(name, value); list.append(row);
      if (readOnly) return;
      const edit = document.createElement('button'); edit.className = 'document-action'; edit.textContent = '直す'; edit.dataset.route = item.route; edit.setAttribute('aria-label', item.label + 'を直す');
      edit.addEventListener('click', () => {
        hearingEdit = { route: item.route, recordId: record.id, returnRoute: 'hearing/confirm' };
      });
      row.append(edit);
    });
    if (readOnly) return;
    const proceed = document.createElement('button'); proceed.className = 'primary-button'; proceed.textContent = 'この内容で進める'; proceed.dataset.route = 'analyzing'; proceed.disabled = !hearingComplete(record); body.append(proceed);
    proceed.addEventListener('click', () => {
      record.confirmedAnswers = steps.map((key, index) => ({ label: questions[index], value: record.answers[key] }));
    });
  }
  function nextPropertyAction(record) {
    if (record.completed) return { text: '市役所の窓口へ提出する', route: 'documents' };
    if (!hearingComplete(record)) return { text: '状況を入力する', route: 'hearing/inheritance' };
    const actions = [
      ['登録申込書を作る', 'create-document'], ['物件情報シートを作る', 'property-info'],
      ['登記事項証明書を取る', 'document-guide'], ['固定資産税の証明を取る', 'document-guide/tax'],
      ['本人確認書類をそろえる', 'document-guide/identity'], ['公図・測量図を取る', 'document-guide/map'],
      ['相続の確認書類を取る', 'document-guide/inheritance'], ['遺産分割協議書をそろえる', 'document-guide/division']
    ];
    const index = progressFor(record).completed.findIndex(value => !value);
    const [text, route] = index < 0 ? ['この物件の準備を完了にする', 'property'] : actions[index];
    return { text, route };
  }
  function preparationButton(record, completed = true) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = completed ? 'primary-button preparation-complete' : 'back-link preparation-undo';
    button.textContent = completed ? 'この物件の準備を完了にする' : '完了を取り消す';
    button.addEventListener('click', event => {
      if (completed && currentRoute === 'documents') {
        event.preventDefault(); event.stopPropagation();
        completeChecklistPreparation(record, button); return;
      }
      record.completed = completed;
      touchRecord(record);
      render();
    });
    return button;
  }
  function showPreparationStatus(status, text, animated = false) {
    status.classList.add('preparation-status');
    const message = document.createElement('span'); message.textContent = text;
    status.replaceChildren(completionMark(true, animated), message);
  }
  function completeChecklistPreparation(record, button) {
    const progress = progressFor(record);
    if (record.completed || progress.count !== progress.total) return;
    const banner = button.closest('.document-readiness');
    const commit = () => { record.completed = true; touchRecord(record); };
    if (reducedMotion()) { commit(); go('property'); return; }
    submitWithFeedback(button, 700, '完了しています', () => {
      commit();
      const status = banner.querySelector('[role="status"]');
      showPreparationStatus(status, '準備が完了しました', true); button.remove();
      let finished = false;
      const finish = () => {
        if (finished) return; finished = true; motionFinishes.delete(finish);
        if (currentRoute === 'documents' && workingRecord().id === record.id && banner.isConnected) go('property');
      };
      if (reducedMotion()) { finish(); return; }
      motionFinishes.add(finish);
      motionLater(finish, 450 + 600);
    });
  }
  const el = (tag, cls, text) => { const node = document.createElement(tag); node.className = cls; if (text !== undefined) node.textContent = text; return node; };
  function preparationSteps(current = null) {
    const overview = current === null;
    const steps = el('ol', overview ? 'detail-steps landing-flow' : 'detail-steps');
    const notes = ['5問・約5分', '必要な書類を案内', '提出のしかたまで'];
    ['質問に答える', '書類をそろえる', '準備完了'].forEach((label, index) => {
      const number = index + 1, finished = overview ? number === 3 : number < current;
      const step = el('li', finished ? 'detail-step is-finished' : 'detail-step');
      if (number === current) step.setAttribute('aria-current', 'step');
      const mark = el('span', 'detail-step-mark', finished ? '✓' : number);
      if (overview) mark.setAttribute('aria-hidden', 'true');
      else if (finished) mark.setAttribute('aria-label', '完了');
      step.append(mark, label);
      if (overview) step.append(el('span', 'landing-step-note', notes[index]));
      steps.append(step);
    });
    return steps;
  }
  function confirmHearingRetry() {
    const dialog = el('dialog', 'hearing-retry-dialog');
    const message = el('p', '', '回答を変えると、必要な書類の判定が変わります。作成済みの書類は作り直しになる場合があります。続けますか');
    message.id = 'hearing-retry-message';
    dialog.setAttribute('aria-labelledby', message.id);
    const cancel = el('button', 'secondary-button', 'キャンセル');
    const proceed = el('button', 'primary-button', '続ける');
    cancel.addEventListener('click', () => dialog.close());
    proceed.addEventListener('click', () => {
      dialog.close();
      go('hearing/inheritance');
    });
    dialog.addEventListener('close', () => dialog.remove());
    dialog.append(message, cancel, proceed);
    app.append(dialog);
    dialog.showModal();
    cancel.focus();
  }

  function renderPropertyDetail(record) {
    const body = app.querySelector('.screen-content'); body.replaceChildren();
    const done = hearingComplete(record), progress = progressFor(record), ready = progress.count === progress.total;
    const count = concerns(record.answers).length, action = nextPropertyAction(record);
    const back = el('a', 'property-back detail-back'); back.href = '#properties'; back.append(lineIcon('back'), document.createTextNode('物件一覧'));
    const header = app.querySelector('.property-header'); header.classList.add('detail-back-row'); header.replaceChildren(back);
    const headingRow = el('div', 'detail-heading-row'), identity = el('div', 'detail-heading-identity');
    const title = el('h1', 'detail-title', record.name);
    const warning = el('a', 'attention-text attention-link', '要確認 ' + count + '件'); warning.href = done ? '#result' : '#hearing/inheritance'; warning.hidden = count === 0;
    identity.append(title, warning);
    const menuBox = el('div', 'detail-menu');
    const {toggle, menu} = propertyMenuControls(record, () => confirmDeletion(record, app.querySelector('.screen'), () => go('properties')));
    menuBox.append(toggle, menu); header.append(menuBox);
    headingRow.append(identity); body.append(headingRow);
    if (record.photo) {
      const photo = el('img', 'detail-photo');
      photo.src = record.photo; photo.alt = record.name + 'の写真';
      body.append(photo);
    }
    if (record.completed) {
      const banner = el('p', 'detail-completion', '準備が完了しました／あとは市役所の窓口へ提出してください'); banner.setAttribute('role', 'status'); body.append(banner);
    }
    const next = el('section', 'detail-next-card');
    const progressSteps = preparationSteps(record.completed ? 4 : !done ? 1 : ready ? 3 : 2);
    const guide = documentGuides.get(action.route);
    const nextLine = el('h2', 'detail-next-line', '次は');
    nextLine.append(el('span', 'detail-next-title', action.text));
    next.append(el('p', 'detail-next-label', '次にやること'), progressSteps, nextLine);
    if (record.completed) {
      const actions = el('div', 'detail-completed-actions');
      const link = el('a', 'submission-link button-like', '提出のしかたを見る');
      link.href = '#submission';
      const documents = el('button', 'secondary-button', '書類を見る');
      documents.dataset.route = action.route;
      actions.append(link, documents);
      next.append(actions);
    } else {
      let nextButton;
      if (ready) { nextButton = preparationButton(record); nextButton.textContent = '完了にする'; nextButton.classList.add('property-primary'); }
      else { nextButton = el('button', 'primary-button property-primary', guide ? '取り方を見る' : !done ? '状況を入力する' : '書類を作る'); nextButton.dataset.route = action.route; }
      next.append(nextButton);
    }
    body.append(next);
    const section = (name, cls) => { const box = el('section', 'detail-data-card ' + cls); box.append(el('h2', 'detail-data-heading', name)); body.append(box); return box; };
    const row = (list, label, value, route, actionLabel, ariaLabel, valueClass = '', enabled = true) => {
      const item = el('div', 'detail-data-row');
      const term = el('dt', 'detail-data-label', label), data = el('dd', 'detail-data-value ' + valueClass, value);
      const button = el(enabled ? 'a' : 'button', 'detail-secondary detail-row-action secondary-button', actionLabel);
      if (enabled) button.href = '#' + route; else { button.type = 'button'; button.disabled = true; }
      button.setAttribute('aria-label', enabled ? ariaLabel : label + 'の案内は状況入力後に表示します');
      item.append(term, data, button); list.append(item);
    };
    const appendDetails = (card, rows, missing, label) => {
      if (rows.childElementCount) card.append(rows);
      if (!missing.length) return;
      const names = missing.slice(0, 2).join('・');
      const more = missing.length > 2 ? 'ほか' + (missing.length - 2) + '件' : '';
      card.append(el('p', 'detail-missing-summary', label + '：' + names + more));
    };
    const info = section('物件の情報', 'detail-info-card'), infoRows = el('dl', 'detail-data-list');
    const details = record.details;
    const registrationRows = [
      ['自治体', record.city],
      ['所在地', record.info[0]],
      ['郵便番号', details.postalCode],
      ['建物種別', details.buildingType],
      ['構造', details.structure],
      ['建築年', details.year],
      ['土地面積', details.landArea, '㎡'],
      ['延床面積', details.area, '㎡'],
      ['空き家になった時期', details.vacantSince]
    ];
    const missingInfo = [];
    registrationRows.forEach(([label, value, unit = '']) => {
      const text = value?.trim();
      if (!text) return missingInfo.push(label);
      const item = el('div', 'detail-data-row');
      const data = el('dd', 'detail-data-value', text + unit);
      item.append(el('dt', 'detail-data-label', label), data);
      infoRows.append(item);
    });
    const editInfo = el('a', 'detail-info-edit secondary-button', '編集する');
    editInfo.href = '#property-edit';
    info.querySelector('.detail-data-heading').append(editInfo);
    appendDetails(info, infoRows, missingInfo, '未入力');

    const hearing = section('ヒアリングの回答', 'detail-info-card detail-hearing');
    const answerRows = el('dl', 'detail-data-list');
    const missingAnswers = [];
    hearingAnswerRows(record).forEach((item, index) => {
      if (!record.answers[steps[index]]) return missingAnswers.push(item.label);
      row(answerRows, item.label, item.value, done ? item.route : 'hearing/inheritance', '編集', item.label + 'を編集');
    });
    const hearingHeading = hearing.querySelector('.detail-data-heading');
    if (!record.confirmedAnswers) {
      const answer = el('a', 'detail-view-answers secondary-button', done ? '回答を確認する' : '回答する');
      answer.href = done ? '#hearing/confirm' : '#hearing/inheritance';
      hearingHeading.append(answer);
    }
    if (done) {
      const retry = el('button', 'hearing-retry secondary-button', '回答をやり直す');
      retry.setAttribute('aria-haspopup', 'dialog');
      retry.addEventListener('click', confirmHearingRetry);
      hearingHeading.append(retry);
    }
    appendDetails(hearing, answerRows, missingAnswers, '未回答');

    const documents = section('進み具合と書類', 'detail-progress-card detail-documents'), metrics = el('dl', 'detail-data-list');
    const canViewDocuments = done || ready || record.completed;
    row(metrics, '進み具合', progress.count + '／' + progress.total + '件', 'documents', '見る', '進み具合を見る', 'detail-progress-count', canViewDocuments);
    row(metrics, '必要な書類', progress.total + '件（そろった書類 ' + progress.count + '件）', 'documents', '見る', 'チェックリストを見る', '', canViewDocuments);
    row(metrics, '作成した書類', [record.applicationCreated, record.propertyCreated].filter(Boolean).length + '件', 'documents', '見る', '作成した書類を見る', 'detail-created-count', canViewDocuments);
    row(metrics, '確認事項', count + '件', 'result', '見る', '結果を見る', 'detail-concern-count', done);
    documents.append(metrics);

    const recent = section('作成した書類', 'detail-recent-documents');
    const historyLink = el('a', 'document-history-link icon-link', 'すべて見る');
    historyLink.href = '#document-history';
    historyLink.append(lineIcon('chevron'));
    recent.querySelector('.detail-data-heading').append(historyLink);
    if (record.generated.length) {
      for (const item of record.generated.slice(0, 2)) recent.append(generatedDocumentCard(item));
    } else {
      recent.append(el('p', 'history-empty', 'まだ作成した書類はありません'));
    }

    const consultation = section('相談先', 'detail-consultation');
    const consultationLink = el('a', 'detail-consultation-link secondary-button', 'この物件の相談先を見る');
    consultationLink.href = '#consultation/property';
    consultation.querySelector('.detail-data-heading').append(consultationLink);
    if (record.completed) { const actions = el('div', 'detail-actions'); actions.append(preparationButton(record, false)); body.append(actions); }
  }

  function drawPropertyCard(record) {
    const element = (tag, className, text) => { const el = document.createElement(tag); el.className = className; if (text !== undefined) el.textContent = text; return el; };
    const card = element('div', 'property-card');
    card.addEventListener('click', () => selectRecord(record));
    const body = element('div', 'property-card-body');
    const main = element('a', 'property-card-main'); main.href = '#property';
    const top = element('div', 'property-card-top');
    const icon = element(record.photo ? 'img' : 'div', 'property-thumbnail');
    if (record.photo) { icon.src = record.photo; icon.alt = ''; }
    else icon.append(lineIcon('home', 32));
    const heading = element('div', 'property-card-heading');
    heading.append(element('h3', 'property-card-title', record.name));
    const identity = element('div', 'property-card-identity'); identity.append(heading);
    top.append(icon, identity); main.append(top); body.append(main);
    if (record.completed) {
      body.classList.add('property-card-body--completed');
      identity.append(element('p', 'property-card-ready', '✓ 準備できました'));
    } else {
      identity.append(element('p', 'property-card-address', record.info[0] || '所在地はまだ入力していません'));
      const next = element('a', 'property-card-next');
      next.href = '#' + nextPropertyAction(record).route;
      const label = hearingComplete(record) ? '書類をそろえる' : '状況を入力する';
      next.append(element('span', '', '次：' + label), lineIcon('chevron'));
      body.append(next);
    }
    card.append(body); return card;
  }
  const documentNames = {
    'create-document': documentExplanations[0].name,
    'property-info': documentExplanations[1].name
  };
  let nextHistoryId = 1;
  const historyDate = new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });

  // The forms already save directly to the record. Keep the previous values
  // of edited fields so discarding a draft preserves unrelated property data.
  function trackDocumentDraft(record, route) {
    const screen = app.firstElementChild;
    const initial = { details: { ...record.details }, shared: { ...record.shared }, repairEdited: record.repairEdited };
    const save = (group, key) => {
      const draft = record.drafts[route] ??= { changes: new Map() };
      draft.savedAt = new Date();
      const field = group + '.' + key;
      const before = group ? initial[group][key] : initial[key];
      const value = group ? record[group][key] : record[key];
      const change = draft.changes.get(field) || { group, key, before };
      change.value = value;
      draft.changes.set(field, change);
    };
    const saveInput = event => {
      const input = event.target;
      if (!input.name) return;
      if (input.name === 'note' || input.name === 'notes') {
        const draft = record.drafts[route] ??= { changes: new Map() };
        // Both documents use the same note. Keep each draft's own edit for resuming.
        const existing = Object.values(record.drafts).find(item => item.note);
        draft.note = {
          before: existing?.note.before ?? { note: initial.shared.note, noteEdited: initial.shared.noteEdited },
          value: { note: record.shared.note, noteEdited: true }
        };
        draft.savedAt = new Date();
      } else {
        save(input.name === 'availableFrom' ? 'shared' : 'details', input.name);
      }
    };
    screen.addEventListener('input', saveInput);
    screen.addEventListener('change', saveInput);
    screen.addEventListener('click', event => {
      const key = event.target.closest('.property-options button')?.closest('[data-field]')?.dataset.field;
      if (!key) return;
      save('details', key);
      if (key === 'repair') save('', 'repairEdited');
    });
  }

  function confirmDraftDeletion(record, route) {
    const dialog = document.createElement('dialog');
    dialog.className = 'draft-delete-dialog';
    const heading = document.createElement('h2');
    heading.id = 'draft-delete-title';
    heading.textContent = documentNames[route] + 'の下書きを削除しますか？';
    dialog.setAttribute('aria-labelledby', heading.id);
    const cancel = document.createElement('button');
    cancel.className = 'draft-cancel';
    cancel.textContent = 'キャンセル';
    const remove = document.createElement('button');
    remove.textContent = '削除';
    remove.className = 'draft-delete';
    cancel.addEventListener('click', () => dialog.close());
    remove.addEventListener('click', () => {
      const draft = record.drafts[route];
      for (const { group, key, before, value } of draft.changes.values()) {
        const target = group ? record[group] : record;
        if (target[key] === value) target[key] = before;
      }
      delete record.drafts[route];
      if (draft.note && record.shared.note === draft.note.value.note) {
        const other = Object.values(record.drafts).find(item => item.note);
        Object.assign(record.shared, other?.note.value ?? draft.note.before);
      }
      dialog.close();
      render();
    });
    dialog.addEventListener('close', () => dialog.remove());
    dialog.append(heading, cancel, remove);
    app.append(dialog);
    dialog.showModal();
    cancel.focus();
  }

  function renderSubmission(record, body, add) {
    const status = add(body, 'div', 'submission-ready');
    status.append(lineIcon('check', 64));
    add(status, 'strong', '', '準備できました');
    const group = title => {
      const section = add(body, 'section', 'submission-group');
      add(section, 'h2', '', title);
      return section;
    };
    add(group('提出先'), 'p', '', record.city + 'の空き家バンク窓口');
    const list = add(group('提出する書類'), 'ul', 'submission-list');
    const sheets = [];
    progressFor(record).completed.forEach((done, index) => {
      if (!done) return;
      const info = documentExplanations[index];
      const sheet = record.generated.find(item => documentNames[item.route] === info.name)?.sheet;
      const row = add(list, 'li', '');
      const item = add(row, sheet ? 'button' : 'div', 'submission-document');
      add(item, 'span', '', '✓');
      item.append(info.name);
      if (!sheet) return;
      sheets.push(sheet);
      item.append(lineIcon('chevron'));
      item.addEventListener('click', () => {
        const preview = add(app, 'dialog', 'submission-preview');
        preview.setAttribute('aria-label', info.name + 'のプレビュー');
        const close = add(preview, 'button', 'secondary-button', '閉じる');
        close.addEventListener('click', () => preview.close());
        preview.append(sheet.cloneNode(true));
        preview.addEventListener('close', () => preview.remove());
        preview.showModal();
      });
    });
    const belongings = group('持っていくもの');
    for (const name of ['本人確認書類', '印鑑']) {
      const label = add(belongings, 'label', '');
      add(label, 'input', '').type = 'checkbox';
      label.append(name);
    }
    add(body, 'p', 'submission-note', 'このサービスでは提出できません。窓口か郵送で提出してください。提出方法は自治体の案内を確認してください');
    const print = add(body, 'button', 'primary-button', '書類を印刷する');
    print.addEventListener('click', () => {
      const pages = add(document.body, 'div', 'submission-print');
      for (const sheet of sheets) pages.append(sheet.cloneNode(true));
      try { window.print(); } finally { pages.remove(); }
    });
  }

  function renderPropertyDocuments(record, entry, submission) {
    const body = app.querySelector('.screen-content');
    const back = app.querySelector('.property-back');
    back.href = entry ? '#document-history' : '#property';
    back.textContent = entry ? '生成書類履歴' : '物件詳細';
    app.querySelector('.property-header').replaceChildren(back);
    body.replaceChildren();
    const add = (parent, tag, className, text) => {
      const node = document.createElement(tag);
      node.className = className;
      if (text) node.textContent = text;
      parent.append(node);
      return node;
    };
    const intro = add(body, 'div', 'registration-intro');
    add(intro, 'h1', 'common-screen-title', submission ? '提出のしかた' : entry ? 'プレビュー' : '生成書類履歴');
    add(intro, 'p', '', record.name);
    if (submission) return renderSubmission(record, body, add);
    if (entry) {
      body.append(entry.sheet.cloneNode(true));
      return;
    }
    const drafts = Object.entries(record.drafts);
    if (!drafts.length && !record.generated.length) {
      add(body, 'p', 'history-empty', 'まだ生成した書類はありません');
      return;
    }
    const section = title => {
      const group = add(body, 'section', 'history-group');
      add(group, 'h2', '', title);
      return group;
    };
    if (drafts.length) {
      const saved = section('保存中の下書き');
      for (const [route, draft] of drafts) {
        const item = historyCard('article', route, draft.savedAt);
        saved.append(item);
        const actions = add(item, 'div', 'draft-actions');
        const resume = add(actions, 'a', 'draft-resume', '再開する');
        resume.href = '#' + route;
        resume.addEventListener('click', () => {
          if (draft.note) Object.assign(record.shared, draft.note.value);
        });
        const remove = add(actions, 'button', 'draft-delete', '削除');
        remove.addEventListener('click', () => confirmDraftDeletion(record, route));
      }
    }
    const generated = section('生成した書類');
    for (const item of record.generated) generated.append(generatedDocumentCard(item));
  }

  function historyCard(tag, route, date) {
    const card = el(tag, 'history-card');
    const copy = el('div', 'history-copy');
    const time = el('time', '', historyDate.format(date));
    time.dateTime = date.toISOString();
    copy.append(el('strong', '', documentNames[route]), time);
    card.append(copy);
    return card;
  }

  function generatedDocumentCard(item) {
    const link = historyCard('a', item.route, item.createdAt);
    link.href = '#document-history/' + item.id;
    link.append(el('span', 'status-label status-complete', '作成済み'));
    return link;
  }

  function propertyFieldValue(details, key, unit = '') {
    if (details[key + 'Unknown']) return 'わからない';
    const value = details[key];
    return value?.trim() ? value + unit : '';
  }

  function setupDocumentProgress(requiredValues) {
    const screen = app.firstElementChild;
    const band = document.createElement('div');
    band.className = 'document-input-progress';
    const status = document.createElement('strong');
    status.setAttribute('role', 'status');
    const count = document.createElement('span');
    const bar = document.createElement('progress');
    bar.setAttribute('aria-label', '必須項目の入力状況');
    band.append(status, count, bar);
    screen.querySelector('.property-header').after(band);

    function update() {
      const values = requiredValues();
      const filled = values.filter(value => String(value ?? '').trim()).length;
      if (bar.max === values.length && bar.value === filled) return;
      const remaining = values.length - filled;
      status.textContent = remaining ? 'あと' + remaining + '項目' : '入力できました';
      count.textContent = filled + ' / ' + values.length;
      bar.max = values.length;
      bar.value = filled;
    }
    screen.addEventListener('input', update);
    screen.addEventListener('change', update);
    screen.addEventListener('focusin', () => requestAnimationFrame(keepDocumentInputVisible));
    update();
    return update;
  }

  function keepDocumentInputVisible() {
    const input = document.activeElement;
    if (!input.matches('input:not([type="checkbox"]), textarea')) return;
    const band = input.closest('.screen')?.querySelector('.document-input-progress');
    if (!band) return;
    const viewport = window.visualViewport;
    const top = Math.max(band.getBoundingClientRect().bottom, viewport?.offsetTop || 0) + 12;
    const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
    const rect = input.getBoundingClientRect();
    if (rect.top < top) window.scrollBy(0, rect.top - top);
    else if (rect.bottom > bottom) window.scrollBy(0, Math.min(rect.top - top, rect.bottom - bottom + 12));
  }
  window.visualViewport?.addEventListener('resize', keepDocumentInputVisible);

  function propertySheetUsage(record) {
    return record.details.usage ?? record.info[1];
  }

  function renderPropertyInfo(record) {
    const body = app.querySelector('.screen-content'); body.replaceChildren();
    const heading = document.createElement('h1'); heading.className = 'question-title'; heading.textContent = '物件情報の入力';
    const description = document.createElement('p'); description.textContent = '物件情報シートに使う情報です。分かる分だけで大丈夫です';
    body.append(heading, description);
    const details = record.details;
    const updateProgress = setupDocumentProgress(() => [
      record.info[0], propertySheetUsage(record), propertyFieldValue(details, 'landArea'), details.structure,
      details.floors, propertyFieldValue(details, 'year'), propertyFieldValue(details, 'area'),
      details.layout, details.toilet, details.parking, details.repair, details.vacantSince
    ]);
    const auto = document.createElement('dl'); auto.className = 'mypage-details property-auto';
    const addressRow = el('div', '');
    addressRow.append(el('dt', 'document-required', '所在地（物件登録より）'), el('dd', '', record.info[0]));
    auto.append(addressRow);
    body.append(auto);
    const section = name => { const h = document.createElement('h2'); h.className = 'property-info-section'; h.textContent = name; body.append(h); };
    const field = (name, key) => { const box = document.createElement('fieldset'); box.className = 'property-info-field'; box.dataset.field = key; const legend = document.createElement('legend'); legend.textContent = name; if (!optionalDocumentFields.has(name.split('（')[0])) legend.className = 'document-required'; box.append(legend); body.append(box); return box; };
    const chips = (name, key, options, selected = details[key]) => {
      const box = field(name, key); const group = document.createElement('div'); group.className = 'property-options'; box.append(group);
      options.forEach(value => {
        const button = document.createElement('button'); button.type = 'button'; button.textContent = value;
        button.setAttribute('aria-pressed', String(selected === value));
        button.addEventListener('click', () => {
          details[key] = value; if (key === 'repair') { record.repairEdited = true; box.querySelector('legend').textContent = '補修の要否'; }
          group.querySelectorAll('button').forEach(el => el.setAttribute('aria-pressed', String(el === button)));
          if (key === 'parking') { box.querySelector('.parking-count').hidden = value !== 'ある'; box.dispatchEvent(new Event('change', { bubbles: true })); }
          updateProgress();
        }); group.append(button);
      }); return box;
    };
    const textField = (name, key, placeholder, numeric = false, unit = '', unknown = false) => {
      const box = field(name, key); const row = document.createElement('div'); row.className = 'property-input-unit';
      const input = document.createElement('input'); input.className = 'address-field'; input.type = 'text'; input.name = key;
      input.setAttribute('aria-label', name); input.placeholder = placeholder; input.value = details[key] || '';
      if (numeric) input.inputMode = 'numeric';
      input.addEventListener('input', () => { details[key] = input.value; }); row.append(input);
      if (unit) { const suffix = document.createElement('span'); suffix.textContent = unit; row.append(suffix); } box.append(row);
      if (unknown) {
        const label = document.createElement('label'); label.className = 'property-unknown';
        const check = document.createElement('input'); check.type = 'checkbox'; check.name = key + 'Unknown'; check.checked = Boolean(details[key + 'Unknown']);
        input.disabled = check.checked;
        check.addEventListener('change', () => { details[key + 'Unknown'] = check.checked; input.disabled = check.checked; });
        label.append(check, 'わからない'); box.append(label);
      } return box;
    };
    const usageOptions = ['売却', '賃貸', '未定'];
    if (record.info[1] === '自己使用') usageOptions.push('自己使用');
    chips('希望種別', 'usage', usageOptions, propertySheetUsage(record));
    section('土地と建物のこと');
    textField('土地面積', 'landArea', '例：200', true, '㎡', true);
    chips('構造', 'structure', ['木造', '鉄骨造', ...(details.structure === '鉄筋コンクリート造' ? [details.structure] : []), 'その他', 'わからない']);
    chips('階数', 'floors', ['平屋', '2階建て', 'その他']);
    textField('建築年', 'year', '例：1985', true, '年', true);
    textField('延床面積', 'area', '例：100', true, '㎡', true);
    section('間取りと設備');
    textField('間取り', 'layout', '例：4LDK');
    chips('トイレ', 'toilet', ['水洗', '汲み取り', 'わからない']);
    chips('水道（任意）', 'water', ['上水道', '井戸', 'わからない']);
    chips('下水（任意）', 'sewage', ['下水道', '浄化槽', 'わからない']);
    chips('ガス（任意）', 'gas', ['都市ガス', 'プロパン', 'なし', 'わからない']);
    chips('風呂（任意）', 'bath', ['ある', 'ない', 'わからない']);
    const parking = chips('駐車場', 'parking', ['ある', 'ない']);
    const parkingCount = document.createElement('label'); parkingCount.className = 'parking-count'; parkingCount.hidden = details.parking !== 'ある'; parkingCount.textContent = '台数（任意）';
    const count = document.createElement('input'); count.className = 'address-field'; count.type = 'text'; count.name = 'parkingCount'; count.inputMode = 'numeric'; count.value = details.parkingCount || '';
    count.addEventListener('input', () => { details.parkingCount = count.value; }); parkingCount.append(count, '台'); parking.append(parkingCount);
    section('周辺のこと（任意）');
    textField('最寄りの駅・バス停（任意）', 'transport', '例：〇〇駅まで徒歩15分／△△バス停まで車で5分', false, '', true);
    section('状態と希望');
    const repairFromHearing = !record.repairEdited && ['そのまま使えそう', '修繕が必要', '建物の状態を確認していない', 'わからない'].includes(record.answers.building);
    chips('補修の要否' + (repairFromHearing ? '（ヒアリングより）' : ''), 'repair', ['いらない', '少し必要', '大きく必要', 'わからない']);
    textField('空き家になった時期', 'vacantSince', '例：2023年ごろ');
    textField('希望価格（万円・任意）', 'price', '例：500', true, '万円');
    const notes = field('特記事項（任意）', 'notes'); const textarea = document.createElement('textarea'); textarea.className = 'address-field'; textarea.name = 'notes'; textarea.setAttribute('aria-label', '特記事項');
    bindNote(record, textarea); notes.append(textarea);
    const hint = document.createElement('p'); hint.className = 'document-submission'; hint.textContent = '水道・下水・ガス・風呂・駐車場の台数・最寄りの駅やバス停・希望価格・特記事項は任意です。入力進捗には含みません。'; body.append(hint);
    const button = document.createElement('button'); button.className = 'primary-button'; button.textContent = 'プレビューを見る'; button.dataset.route = 'property-preview'; body.append(button);
    const back = document.createElement('a'); back.className = 'back-link'; back.href = '#documents'; back.textContent = 'チェックリストに戻る'; body.append(back);
  }
  function loadOptionalImage(image, source, frame) {
    const show = visible => { image.hidden = !visible; if (frame) frame.hidden = !visible; };
    show(false);
    image.addEventListener('load', () => show(true));
    image.addEventListener('error', () => show(false));
    image.src = source;
  }

  function renderDocumentGuide(guide, record) {
    const body = app.querySelector('.screen-content'); body.replaceChildren();
    const add = (tag, text, className, parent = body) => {
      const el = document.createElement(tag);
      if (tag === 'dd') el.textContent = text;
      else appendDocumentText(el, text);
      if (className) el.className = className;
      parent.append(el);
      return el;
    };
    add('h1', guide.name + 'の取り方', 'document-guide-title detail-title');
    add('p', documentExplanations[guide.index + 2].reason, 'document-reason');
    if (guide.index === 0 && ['亡くなった方のまま', 'わからない'].includes(record.answers.ownership)) {
      const flag = add('section', '', 'guide-registration-flag'); flag.setAttribute('role', 'note');
      add('h2', '相続登記の確認が必要です', 'detail-heading', flag);
      add('p', 'ヒアリングの名義の回答：' + record.answers.ownership, 'document-submission', flag);
      add('p', '登記事項証明書で名義の状態を確かめ、相続登記について法務局や司法書士に相談してください', '', flag);
    }
    add('h2', 'どこで', 'detail-heading');
    add('p', guide.where, 'guide-where');
    if (guide.cardSteps) {
      const addCard = (list, icon, label, description) => {
        const card = add('li', '', 'guide-card', list);
        const image = document.createElement('img');
        image.alt = '';
        image.src = 'assets/icons/' + icon + '.svg';
        add('span', '', 'guide-card-icon', card).append(image);
        add('strong', label, '', card);
        if (description) add('span', description, 'guide-card-description', card);
      };
      add('h2', '必要なもの', 'detail-heading');
      const supplies = add('ul', '', 'guide-supplies', body);
      guide.supplies.forEach(item => addCard(supplies, ...item));
      if (guide.note) add('p', guide.note);
      if (guide.conditions) add('p', guide.conditions, 'document-submission');
      add('h2', '手順', 'detail-heading');
      const steps = add('ol', '', 'guide-card-steps', body);
      guide.cardSteps.forEach(step => addCard(steps, ...step));
      addCard(steps, 'check', '取得済みにする', 'そろったら下の「取得した」を押します');
    } else {
      add('h2', '取り方', 'detail-heading');
      const methods = document.createElement('ol'); methods.className = 'guide-methods'; body.append(methods);
      guide.methods.forEach((method, index) => {
        const item = add('li', method, '', methods);
        if (index === 0 && guide.official) { const link = add('a', '公式サイトで請求する', 'guide-official-link icon-link', item); link.append(lineIcon('chevron')); link.href = guide.official; link.target = '_blank'; link.rel = 'noopener noreferrer'; }
      });
      if (guide.fee) add('p', guide.fee, 'document-submission');
      if (guide.onlineSteps) {
        const online = add('section', '', 'guide-online');
        add('h2', '公式サイトでの請求の仕方', 'detail-heading', online);
        const list = add('ol', '', 'guide-online-steps', online);
        guide.onlineSteps.forEach(({ text, figure, figures }) => {
          const item = add('li', text, '', list);
          (figures || (figure ? [figure] : [])).forEach(figure => {
            const frame = add('figure', '', 'guide-online-figure', item);
            const image = document.createElement('img');
            image.alt = '';
            image.hidden = true;
            frame.append(image);
            add('figcaption', figure.caption, '', frame);
            const fallback = guide.index === 0 && figure.file === 'guide-online-2.png'
              ? '所在地・地番・家屋番号を入力する画面' : figure.caption;
            add('p', fallback, 'guide-online-placeholder', item);
            loadOptionalImage(image, guideImageSources[figure.file] || 'assets/' + figure.file, frame);
          });
        });
        add('p', guide.onlineHours, 'document-submission', online);
      }
      add('h2', '必要なもの', 'detail-heading');
      add('p', guide.needed, 'document-guide-name');
      if (guide.neededNote) add('p', guide.neededNote, 'document-submission guide-needed-note');
      if (guide.note) add('p', guide.note);
      if (guide.conditions) add('p', guide.conditions, 'document-submission');
      add('h2', '手順', 'detail-heading');
      const steps = document.createElement('ol'); steps.className = 'guide-steps'; body.append(steps);
      guide.steps.forEach(step => add('li', step, '', steps));
    }
    if (guide.requestInfo) {
      const info = add('section', '', 'guide-request-info');
      add('h2', '請求に使う情報', 'detail-heading', info);
      if (guide.requestInfo === 'applicant') {
        add('p', '亡くなった方の本籍と筆頭者（戸籍の最初に書かれている人）が必要です。', 'guide-where', info);
        add('p', '住民票の除票や、以前の戸籍謄本で確認できます', 'document-submission', info);
      }
      const fields = add('dl', '', 'mypage-details', info);
      const requestFields = [];
      if (guide.requestInfo === 'property') {
        requestFields.push(['物件の所在地', record.info[0] || '所在地はまだ入力していません']);
      }
      requestFields.push(['申請者の氏名', applicant.name], ['申請者の住所', applicant.address]);
      requestFields.forEach(([name, value]) => {
        const row = add('div', '', '', fields);
        add('dt', name, '', row);
        add('dd', value || '未入力', '', row);
      });
      if (guide.onlineSteps) {
        add('p', '地番や家屋番号は、必要に応じて固定資産税の課税明細書などで確認してください。分からない場合は法務局にご確認ください。', 'document-submission', info);
      }
    }
    const received = document.createElement('section'); received.className = 'guide-received'; body.append(received);
    add('h2', '手元に届いたら', 'detail-heading', received);
    add('p', guide.received, 'guide-received-point', received);
    add('p', '証明書は、発行から3か月以内のものを求める市が多いです。古くなったら取り直しになることがあります', 'document-submission guide-freshness-note', received);
    const actions = document.createElement('div'); actions.className = 'question-actions'; body.append(actions);
    add('p', '押すと、チェックリストで『取得済み』になります', 'field-explanation', actions);
    const acquired = add('button', '取得した（チェックリストに印を付ける）', 'primary-button', actions); acquired.type = 'button'; acquired.dataset.route = 'documents';
    acquired.addEventListener('click', () => {
      if (!record.acquired?.[guide.index]) acquiredFeedback = { recordId: record.id, index: guide.index };
      record.acquired = [...(record.acquired || [])]; record.acquired[guide.index] = true; touchRecord(record);
    });
    const back = add('a', 'チェックリストに戻る', 'back-link', actions); back.href = '#documents';
  }
  function showConsultationMemo(record, items, trigger) {
    const dialog = document.createElement('dialog');
    dialog.className = 'consultation-memo';
    const title = document.createElement('h2');
    title.id = 'consultation-memo-title';
    title.textContent = '相談メモ';
    dialog.setAttribute('aria-labelledby', title.id);

    const answersTitle = document.createElement('h3');
    answersTitle.textContent = 'ヒアリングの回答';
    const answersList = document.createElement('dl');
    answersList.className = 'mypage-details';
    [{ label: '所在地', value: record.info[0] || '未回答' }, ...hearingAnswerRows(record)].forEach(({ label, value }) => {
      const row = document.createElement('div');
      const name = document.createElement('dt');
      const answer = document.createElement('dd');
      name.textContent = label;
      answer.textContent = value;
      row.append(name, answer);
      answersList.append(row);
    });

    const concernsTitle = document.createElement('h3');
    concernsTitle.textContent = '確認事項';
    const concernsList = document.createElement(items.length ? 'ul' : 'p');
    concernsList.className = 'consultation-memo-concerns';
    items.forEach(({ text }) => {
      const item = document.createElement('li');
      item.textContent = text;
      concernsList.append(item);
    });
    if (!items.length) concernsList.textContent = '確認事項はありません';

    const progress = document.createElement('p');
    const { count, total } = progressFor(record);
    progress.textContent = '進み具合 ' + count + ' / ' + total + '件';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'primary-button';
    close.textContent = '閉じる';
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { dialog.remove(); if (trigger.isConnected) trigger.focus(); });
    dialog.append(title, answersTitle, answersList, concernsTitle, concernsList, progress, close);
    app.append(dialog);
    dialog.showModal();
    close.focus();
  }

  function showTopicMemo(record, topic, trigger) {
    const dialog = el('dialog', 'topic-memo');
    const title = el('h2', '', '相談メモ');
    title.id = 'topic-memo-title';
    dialog.setAttribute('aria-labelledby', title.id);
    const fields = [
      ['物件名', record.name], ['所在地', record.info[0]],
      ['相続状況', record.answers.inheritance], ['名義', record.answers.ownership],
      ['困りごと', topic.title], ['相談先', topic.advisor]
    ];
    const list = el('dl', 'mypage-details');
    for (const [label, value] of fields) {
      const row = el('div', '');
      row.append(el('dt', '', label), el('dd', '', value || '未入力'));
      list.append(row);
    }
    dialog.append(title, list);
    if (fields.some(([, value]) => !value)) {
      dialog.append(el('p', '', '未入力の項目を入力してください'));
    }
    const back = el('button', 'secondary-button', '相談先に戻る');
    back.type = 'button';
    back.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (trigger.isConnected) trigger.focus();
    });
    dialog.append(back);
    app.append(dialog);
    dialog.showModal();
  }

  function renderConsultation(record) {
    const propertyMode = currentRoute !== 'consultation';
    const registered = records.includes(record);
    const header = app.querySelector('.property-header');
    header.hidden = !propertyMode;
    header.querySelector('b').textContent = propertyMode ? registered ? record.name : '物件が選択されていません' : '';
    const origin = currentRoute === 'consultation/result' ? 'result' : 'property';
    const back = app.querySelector('button[data-route="result"]');
    back.hidden = !propertyMode;
    if (propertyMode) {
      back.textContent = origin === 'result' ? '状況の整理に戻る' : '物件詳細に戻る';
      back.dataset.route = origin;
      const topBack = header.querySelector('a'); topBack.href = '#' + origin; topBack.textContent = back.textContent;
    }
    const list = app.querySelector('.consultation-list');
    const materials = ['相談メモ', '相続人の一覧と話し合いの経過', '固定資産税の証明', '登録申込書と物件情報シート'];
    const searchTips = [
      '司法書士会の相談窓口や、法テラスで紹介を受けられます',
      '弁護士会の法律相談や、法テラスで紹介を受けられます',
      '税理士会の無料相談や、税務署で相談できます',
      '市役所の空き家バンク窓口で相談できます'
    ];
    const topics = [...list.children].map((row, index) => ({
      title: row.firstElementChild.textContent,
      advisor: row.lastElementChild.textContent,
      searchTip: '探し方：' + searchTips[index],
      material: '相談のときに持っていくもの：' + materials[index]
    }));
    list.before(el('h2', 'consultation-question', '何に困っていますか'));
    list.replaceChildren(...topics.map(topic => {
      const row = el('details', 'consultation-topic');
      row.setAttribute('name', 'consultation-topic');
      const summary = el('summary', 'consultation-toggle', topic.title);
      const arrow = el('span', '', '›');
      arrow.setAttribute('aria-hidden', 'true');
      summary.append(arrow);
      const create = el('button', 'primary-button', '相談メモを作る');
      create.type = 'button';
      create.addEventListener('click', () => showTopicMemo(record, topic, create));
      row.append(summary, el('p', '', '相談先は' + topic.advisor + 'です'),
        el('p', 'consultation-material', topic.searchTip),
        el('p', 'consultation-material', topic.material), create);
      return row;
    }));

    if (!propertyMode || !registered || !hearingComplete(record)) return;
    const items = concerns(record.answers);
    const { inheritance, ownership, heirs } = record.answers;
    let recommendation;
    if (inheritance !== '手続きは終わっている' || ['亡くなった方のまま', 'わからない'].includes(ownership)) {
      recommendation = [topics[0], '名義や相続手続きの確認が必要です'];
    } else if (heirs === 'ほかにいる') {
      recommendation = [topics[1], 'ほかの相続人との話し合いが必要です'];
    }
    if (recommendation) {
      const [topic, reason] = recommendation;
      const guidance = el('section', 'consultation-guidance');
      guidance.append(el('h2', '', 'あなたの場合は' + topic.advisor),
        el('p', '', reason), el('p', 'consultation-material', topic.material));
      list.before(guidance);
    }

    const memo = document.createElement('button');
    memo.type = 'button';
    memo.className = 'primary-button';
    memo.textContent = '相談メモを見る';
    memo.addEventListener('click', () => showConsultationMemo(record, items, memo));
    back.before(memo);
  }

  function renderDocumentRow(info, index, record, remaining) {
    const createdDocument = index < 2;
    const done = createdDocument ? (index === 0 ? record.applicationCreated : record.propertyCreated) : checklist(record)[index - 2];
    const row = document.createElement('div'); row.className = 'document-item';
    const route = createdDocument
      ? (index === 0 ? 'create-document' : 'property-info')
      : [...documentGuides].find(([, guide]) => guide.index === index - 2)[0];
    const heading = document.createElement('div'); heading.className = 'document-row';
    const name = document.createElement(createdDocument ? 'div' : 'span'); name.className = 'document-name'; appendDocumentText(name, info.name);
    if (createdDocument) name.style.fontWeight = '700';
    const explanation = document.createElement('button'); explanation.type = 'button'; explanation.className = 'document-info-button'; explanation.append(lineIcon('info'));
    explanation.setAttribute('aria-label', info.name + 'が必要な理由'); explanation.setAttribute('aria-haspopup', 'dialog');
    explanation.addEventListener('click', () => showDocumentExplanation(info, explanation));
    const status = document.createElement('span'); status.className = 'status-label ' + (done ? 'status-complete' : 'status-not-started');
    status.textContent = createdDocument ? (done ? '作成済み' : '未作成') : (done ? '取得済み' : '未取得');
    if (!createdDocument && acquiredFeedback?.recordId === record.id && acquiredFeedback.index === index - 2 && !reducedMotion()) status.classList.add('is-newly-acquired');
    heading.append(name, explanation, status);
    const reason = document.createElement('p'); reason.className = 'document-reason'; reason.textContent = info.reason;
    row.append(heading, reason);
    if (!createdDocument) {
      const guide = document.createElement('a');
      guide.className = 'document-action secondary-button';
      guide.href = '#' + route;
      guide.textContent = '取得先を見る';
      row.append(guide);
    }
    if (createdDocument) {
      const button = document.createElement('button'); button.className = 'document-action'; button.textContent = done ? '編集する' : '書類を作る'; button.dataset.route = route; row.append(button);
      if (index === 0 && done && remaining) { const note = document.createElement('p'); note.className = 'document-submission'; note.textContent = '提出は、ほかの書類がそろってからです'; row.append(note); }
    }
    return row;
  }

  function editMissingPreviewField(label, property, record) {
    // Render during the tap so focusing a text input retains mobile keyboard activation.
    history.pushState(null, '', property ? '#property-info' : '#create-document');
    render();
    const fieldKeys = {
      '希望種別': 'usage', '土地面積': 'landArea', '構造': 'structure', '階数': 'floors', '建築年': 'year',
      '延床面積': 'area', '間取り': 'layout', 'トイレ': 'toilet', '水道': 'water',
      '下水': 'sewage', 'ガス': 'gas', '風呂': 'bath', '駐車場': 'parking',
      '補修の要否': 'repair', '空き家になった時期': 'vacantSince', '希望価格': 'price',
      '最寄りの駅・バス停': 'transport', '利用可能時期': 'availableFrom', '特記事項': property ? 'notes' : 'note'
    };
    const key = fieldKeys[label];
    const group = app.querySelector(`[data-field="${key}"]`);
    let target = group
      ? group.querySelector('input:not(:disabled), textarea, button')
      : app.querySelector(`[name="${key}"]`);
    if (!target) {
      // Shared and prefilled values normally have no input on this document's form.
      const sources = {
        '利用可能時期': [record.shared, 'availableFrom'], '所在地': [record.info, 0],
        '希望種別': [record.info, 1], '申込者と所有者の関係': [record.info, 2],
        '住所': [applicant, 'address'], '氏名': [applicant, 'name'], '電話番号': [applicant, 'phone']
      };
      const [source, field] = sources[label];
      const wrapper = document.createElement('label');
      wrapper.className = 'address-label';
      wrapper.textContent = label;
      const mark = document.createElement('span'); mark.className = 'required-mark'; mark.textContent = '*'; wrapper.append(mark);
      target = document.createElement('input');
      target.className = 'address-field';
      target.value = source[field] || '';
      target.addEventListener('input', () => { source[field] = target.value; });
      wrapper.append(target);
      app.querySelector('.screen-content h1, .screen-content > :first-child').after(wrapper);
    }
    target.classList.add('preview-edit-target');
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'center' });
  }

  function configureFeatures(base, entry) {
    const record = workingRecord();
    if (base === 'auth-callback') return renderAuthCallback();
    if (base === 'document-history' || base === 'history-preview' || base === 'submission') {
      renderPropertyDocuments(record, entry, base === 'submission');
      return;
    }
    if (base === 'hearing-confirm' || base === 'confirmed-answers') renderHearingConfirm(record, base === 'confirmed-answers');
    if (base === 'analyzing') {
      renderProcessingSteps(app.querySelector('.screen-content'), {
        heading: '状況を整理しています',
        verified: '回答を受け付けました',
        processing: '状況を整理しています',
        done: '状況の整理ができました'
      }, () => go('result'));
    }
    if (base === 'unsupported') app.querySelector('.municipal-link').addEventListener('click', event => event.preventDefault());
    if (base === 'complete') {
      const name = record.lastCreatedDocument === 'property' ? '物件情報シート' : '空き家バンク登録申込書';
      app.querySelector('.completion-title').textContent = name + 'ができました';
      app.querySelector('.completion-document-name').textContent = name + '（PDF）';
      app.querySelector('.property-header b').textContent = record.name;
      const pdf = controls().find(el => el.textContent === 'PDFを保存する');
      pdf.addEventListener('click', () => { pdf.textContent = '保存しました'; pdf.disabled = true; });
    }
    const address = record.info[0];
    const usage = usageTypes[record.answers.usage] || '未定';
    if (record.hearingUsage !== usage) { record.info[1] = usage; record.hearingUsage = usage; }
    if (!record.details) record.details = {};
    if (!record.repairEdited) record.details.repair = ({ 'そのまま使えそう': 'いらない', '修繕が必要': '少し必要', '建物の状態を確認していない': 'わからない', 'わからない': 'わからない' })[record.answers.building] || '';
    if (base === 'property') {
      renderPropertyDetail(record);
    }
    if (base === 'result') {
      const body = app.querySelector('.screen-content');
      const actions = body.lastElementChild;
      body.replaceChildren();
      const add = (tag, text, className, parent = body) => { const el = document.createElement(tag); el.textContent = text; if (className) el.className = className; parent.append(el); return el; };
      add('h1', 'あなたの状況', 'common-screen-title');
      body.append(preparationSteps(2));
      const items = concerns(record.answers);
      if (items.length) {
        const warning = add('section', '', 'result-warning');
        add('h2', '⚠ 確認が' + items.length + '件あります', 'application-section-title', warning);
        const list = add('ul', '', 'result-concerns', warning);
        const shortText = {
          inheritance: '名義が亡くなった方のままかもしれません',
          building: '建物の状態が未確認です',
          heirs: 'ほかの相続人がいるため、遺産分割協議書が必要です。'
        };
        items.forEach(item => add('li', shortText[item.step], '', list));
        add('p', '必要な書類の一覧に入っています', 'result-concerns-note', warning);
      }
      const inheritance = { '手続きは終わっている': '相続の手続きは終わっています', '手続きの途中': '相続の手続きは途中です', 'これから行う': '相続の手続きはこれからです', 'わからない': '相続の手続きの進み具合は、まだ確認できていません' };
      const building = { 'そのまま使えそう': '建物はそのまま使えそうです', '修繕が必要': '建物には修繕が必要です', '建物の状態を確認していない': '建物の状態は確かめられていません', 'わからない': '建物の状態は、まだ確認できていません' };
      const summary = add('section', '', 'result-summary-card');
      add('h2', 'いまの状況', 'application-section-title', summary);
      add('p', (inheritance[record.answers.inheritance] || '相続状況は未回答です') + '。' + (building[record.answers.building] || '建物の状態は未回答です') + '。', 'result-summary', summary);
      if (record.answers.inheritance !== '手続きは終わっている') add('p', '名義の手続きが終わるまで、登録は進められません', 'result-caution', summary);
      body.append(actions);
    }
    if (base === 'mypage') {
      const list = app.querySelector('.mypage-details');
      list.replaceChildren();
      applicantFields.forEach(({ key, label }) => {
        const row = document.createElement('div');
        const term = document.createElement('dt');
        const value = document.createElement('dd');
        term.textContent = label;
        value.textContent = applicant[key].trim() || '未入力';
        value.classList.toggle('is-empty', !applicant[key].trim());
        row.append(term, value);
        list.append(row);
      });
      const removeAccount = document.createElement('button');
      removeAccount.className = 'account-delete-link';
      removeAccount.textContent = 'アカウントを削除する';
      removeAccount.setAttribute('aria-haspopup', 'dialog');
      removeAccount.addEventListener('click', () => confirmAccountDeletion(removeAccount));
      app.querySelector('.screen-content').append(removeAccount);
    }
    if (base === 'profile' || base === 'mypage-edit') {
      const fields = app.querySelector('.account-fields');
      const [name, address] = fields.children;
      const kana = name.cloneNode(true);
      kana.querySelector('span').firstChild.nodeValue = 'フリガナ';
      kana.querySelector('input').placeholder = '例：ヤマダ ハナコ';
      address.before(kana);
      const postal = name.cloneNode(true);
      postal.querySelector('span').textContent = '郵便番号（任意）';
      const postalInput = postal.querySelector('input');
      postalInput.placeholder = '例：980-0000';
      postalInput.inputMode = 'numeric';
      postalInput.autocomplete = 'postal-code';
      fields.append(postal);
      const inputs = [...fields.querySelectorAll('input')];
      inputs.forEach((input, index) => {
        input.name = applicantFields[index].key;
        if (base === 'mypage-edit') input.value = applicant[input.name];
      });
      const save = controls().find(el => el.textContent === (base === 'profile' ? '登録して始める' : '保存する'));
      save.classList.add('applicant-save');
    }
    if (base === 'properties') {
      const before = app.querySelector('.property-cards-anchor');
      const parent = before.parentElement;
      const search = app.querySelector('.properties-header input');
      const message = document.createElement('p');
      message.className = 'properties-empty';
      message.setAttribute('role', 'status');
      const add = controls().find(el => el.textContent === '物件を追加する');
      add.classList.add('property-add-button'); add.parentElement.classList.add('property-add-wrapper');
      add.setAttribute('aria-label', '物件を追加する');
      const addLabel = document.createElement('span'); addLabel.className = 'property-add-label'; addLabel.append(lineIcon('plus'), document.createTextNode('物件を追加する'));
      add.replaceChildren(addLabel);
      const headingRow = document.createElement('div'); headingRow.className = 'properties-list-heading';
      const headingText = document.createElement('div'); headingText.className = 'properties-list-heading-text title-with-info';
      const title = document.createElement('h1'); title.className = 'properties-list-title'; title.textContent = '物件一覧';
      const countLabel = document.createElement('p'); countLabel.className = 'properties-count title-info'; countLabel.setAttribute('aria-live', 'polite');
      headingText.append(title, countLabel);
      const headerAdd = document.createElement('button'); headerAdd.className = 'primary-button properties-header-add'; headerAdd.textContent = '物件を追加する'; headerAdd.addEventListener('click', startProperty);
      headingRow.append(headingText, headerAdd);
      const filterData = document.createElement('div'); filterData.className = 'properties-filter-data'; filterData.hidden = true;
      search.type = 'hidden'; search.removeAttribute('placeholder'); filterData.append(search);
      app.querySelector('.properties-header').replaceChildren(headingRow, filterData);
      const emptyState = document.createElement('section'); emptyState.className = 'properties-empty-state'; emptyState.setAttribute('aria-labelledby', 'properties-empty-title');
      const emptyIcon = document.createElement('div'); emptyIcon.className = 'property-card-icon'; emptyIcon.append(lineIcon('home', 32));
      const emptyTitle = document.createElement('h2'); emptyTitle.id = 'properties-empty-title'; emptyTitle.className = 'properties-empty-title'; emptyTitle.textContent = 'まだ物件がありません';
      const emptyDescription = document.createElement('p'); emptyDescription.className = 'properties-empty-description'; emptyDescription.textContent = '次にやること：空き家の所在地を入力して、手続きを始めましょう';
      const emptyAdd = document.createElement('button'); emptyAdd.className = 'primary-button properties-empty-add'; emptyAdd.textContent = '物件を追加する'; emptyAdd.addEventListener('click', startProperty);
      emptyState.append(emptyIcon, emptyTitle, emptyDescription, emptyAdd); parent.insertBefore(emptyState, before);
      const normalize = value => value.replace(/\s+/g, '');
      const filterCards = () => {
        countLabel.textContent = records.length + '件';
        const query = normalize(search.value);
        const noProperties = records.length === 0;
        emptyState.hidden = !noProperties || Boolean(query);
        parent.classList.toggle('is-empty', noProperties && !query);
        add.parentElement.hidden = noProperties;
        parent.querySelectorAll('.property-group').forEach(group => group.remove());
        const visible = records.filter(item => !query ||
          [item.name, item.info[0]].some(value => normalize(value).includes(query)));
        for (const completed of [false, true]) {
          const items = visible.filter(item => item.completed === completed);
          if (!items.length) continue;
          const group = document.createElement('section');
          group.className = 'property-group';
          const heading = document.createElement('h2');
          heading.textContent = (completed ? '準備できました' : '準備中') + '（' + items.length + '件）';
          group.append(heading);
          items.forEach(item => {
            const wrapper = document.createElement('div'); wrapper.className = 'property-card-wrapper';
            const {toggle, menu} = propertyMenuControls(item, () => confirmDeletion(item, wrapper, filterCards));
            if (completed) toggle.classList.add('property-menu-toggle--completed');
            wrapper.append(drawPropertyCard(item), toggle, menu);
            group.append(wrapper);
          });
          parent.insertBefore(group, before);
        }
        if (visible.length || !query && noProperties) {
          message.remove();
        } else {
          message.textContent = query ? '『' + search.value + '』に合う物件がありません' : '物件がありません';
          parent.insertBefore(message, before);
        }
      };
      search.addEventListener('input', filterCards);
      filterCards();
      add.addEventListener('click', startProperty);
    }
    if (base === 'documents') {
      const progress = progressFor(record), remaining = progress.total - progress.count;
      const groups = app.querySelectorAll('.document-group');
      groups[0].replaceChildren(...documentExplanations.slice(0, 2).map((info, index) => renderDocumentRow(info, index, record, remaining)));
      groups[1].replaceChildren(...documentExplanations.slice(2, progress.total).map((info, index) => renderDocumentRow(info, index + 2, record, remaining)));
      const banner = document.createElement('div');
      banner.className = 'document-readiness' + (remaining === 0 ? ' is-ready' : '');
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      if (record.completed) {
        showPreparationStatus(status, '準備は完了しています');
      } else if (remaining) {
        const count = document.createElement('strong');
        count.className = 'document-readiness-count';
        count.textContent = remaining;
        status.append('提出に必要な書類：あと ', count, '件');
      } else {
        status.textContent = 'すべての書類がそろいました。市役所の窓口へ提出できます';
      }
      const bar = document.createElement('progress');
      bar.className = 'document-progress';
      bar.max = progress.total;
      bar.value = progress.count;
      bar.setAttribute('aria-label', '書類の準備状況');
      const progressLabel = document.createElement('p');
      progressLabel.className = 'document-progress-label';
      progressLabel.textContent = progress.count + ' / ' + progress.total + '件 そろっています';
      banner.append(status, bar, progressLabel);
      if (!remaining && !record.completed) banner.append(preparationButton(record));
      app.querySelector('.screen-content').insertBefore(banner, app.querySelector('.screen-content').children[1]);
      acquiredFeedback = null;
      const oldButton = controls().find(el => el.textContent === '書類を作る' && el.dataset.route === 'create-document' && !el.classList.contains('document-action'));
      if (oldButton) oldButton.parentElement.remove();
    }
    if (base === 'consultation') renderConsultation(record);
    if (base === 'document-guide') renderDocumentGuide(documentGuides.get(currentRoute), record);
    if (base === 'create-document') {
      const summary = Array.from(app.querySelectorAll('div')).find(el => el.textContent === '登録した本人情報');
      summary.textContent = applicant.name + '／' + applicant.address + '／' + applicant.phone;
      const locationLabel = Array.from(app.querySelectorAll('div')).find(el => el.textContent === '物件の所在地');
      locationLabel.nextElementSibling.textContent = address;
      locationLabel.parentElement.querySelector('span:last-child').textContent = '物件登録より';
      const usageValue = app.querySelector('.application-usage-value');
      usageValue.textContent = usage;
      [summary.previousElementSibling, locationLabel, usageValue.previousElementSibling].forEach(label => label.classList.add('document-required'));
      const availableFrom = app.querySelector('input');
      const note = app.querySelector('textarea');
      availableFrom.name = 'availableFrom'; availableFrom.value = record.shared.availableFrom;
      note.previousElementSibling.append('（任意）');
      if (!record.shared.noteEdited) record.shared.note = descriptionDraft(record);
      note.name = 'note';
      bindNote(record, note);
      const save = () => { record.shared.availableFrom = availableFrom.value; };
      availableFrom.addEventListener('input', save);
      setupDocumentProgress(() => [
        applicant.name.trim() && applicant.address.trim() && applicant.phone.trim(),
        record.info[0], record.info[1], availableFrom.value
      ]);
      controls().find(el => el.textContent === 'プレビューを見る').addEventListener('click', save);
    }
    if (base === 'property-info') {
      renderPropertyInfo(record);
    }
    if (base === 'create-document' || base === 'property-info') trackDocumentDraft(record, base);
    if (base === 'preview' || base === 'property-preview') {
      const property = base === 'property-preview';
      const sheet = app.querySelector('.application-sheet');
      const rows = Array.from(sheet.querySelectorAll('.preview-field'));
      if (property) {
        sheet.replaceChildren();
        const number = document.createElement('p'); number.className = 'application-form-number'; number.textContent = '様式第2号'; sheet.append(number);
        const title = document.createElement('h2'); title.className = 'application-title'; title.id = 'application-title'; title.textContent = '物件情報シート'; sheet.append(title);
        const fields = document.createElement('dl'); fields.className = 'application-fields';
        const details = record.details;
        const rows = [['所在地', record.info[0]], ['希望種別', propertySheetUsage(record)], ['希望価格', details.price], ['構造', details.structure], ['階数', details.floors], ['建築年', propertyFieldValue(details, 'year', '年')], ['延床面積', propertyFieldValue(details, 'area', '㎡')], ['間取り', details.layout], ['トイレ', details.toilet], ['駐車場', details.parking === 'ある' && details.parkingCount?.trim() ? 'ある（' + details.parkingCount + '台）' : details.parking], ['補修の要否', details.repair], ['空き家になった時期', details.vacantSince], ['利用可能時期', record.shared.availableFrom], ['特記事項', record.shared.note]];
        rows.find(([name]) => name === '希望価格')[1] = details.price?.trim() ? details.price + '万円' : '';
        rows.splice(2, 0, ['土地面積', propertyFieldValue(details, 'landArea', '㎡')]);
        rows.splice(rows.findIndex(([name]) => name === 'トイレ') + 1, 0, ['水道', details.water], ['下水', details.sewage], ['ガス', details.gas], ['風呂', details.bath]);
        rows.splice(rows.findIndex(([name]) => name === '利用可能時期'), 0, ['最寄りの駅・バス停', propertyFieldValue(details, 'transport')]);
        rows.forEach(([name, text]) => {
          const row = document.createElement('div'); row.className = 'preview-field';
          const label = document.createElement('dt'); label.className = 'preview-label'; label.textContent = name;
          const value = document.createElement('dd'); value.className = 'preview-value'; value.textContent = text || ''; row.append(label, value); fields.append(row);
          if (name === '駐車場' && details.parking === 'ある' && !details.parkingCount?.trim()) {
            const count = document.createElement('span');
            count.className = 'optional-empty';
            count.textContent = '未入力';
            value.append('（台数：', count, '）');
          }
        }); sheet.append(fields);
      } else {
        if (record.city && record.city !== 'その他の自治体') {
          sheet.querySelector('.application-recipient').textContent = record.city + '長 様';
        }
        const dateParts = Object.fromEntries(new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date()).map(part => [part.type, part.value]));
        sheet.querySelector('.application-date').textContent = dateParts.year + '年' + dateParts.month + '月' + dateParts.day + '日';
        rows.forEach(row => {
          const name = row.querySelector('.preview-label').textContent;
          const value = row.querySelector('.preview-value');
          const applicantField = applicantFields.find(field => field.label === name);
          if (applicantField) value.textContent = applicant[applicantField.key];
          if (name === '住所') value.textContent = applicant.address;
          if (name === '所在地') value.textContent = record.info[0];
          if (name === '希望種別') value.textContent = record.info[1];
          if (name === '申込者と所有者の関係') value.textContent = record.info[2];
          if (name === '利用可能時期') value.textContent = record.shared.availableFrom;
          if (name === '特記事項') value.textContent = record.shared.note;
        });
      }
      let missing = 0;
      sheet.querySelectorAll('.preview-field').forEach(row => {
        const value = row.querySelector('.preview-value');
        if (value.textContent.trim()) return;
        const label = row.querySelector('.preview-label').textContent;
        value.textContent = '未入力';
        if (optionalDocumentFields.has(label)) {
          value.classList.add('optional-empty');
          return;
        }
        missing++;
        row.classList.add('missing-field');
        const edit = document.createElement('a');
        edit.className = 'preview-edit-link';
        edit.href = property ? '#property-info' : '#create-document';
        edit.setAttribute('aria-label', label + 'を直す');
        edit.textContent = '›';
        edit.addEventListener('click', event => {
          event.preventDefault();
          editMissingPreviewField(label, property, record);
        });
        value.append(edit);
      });
      const chip = app.querySelector('.preview-completeness');
      chip.classList.toggle('has-missing', missing > 0);
      chip.querySelector('span').textContent = missing ? '未入力：' + missing + '項目' : 'すべて入力できています';
      if (missing) {
        const summary = chip.cloneNode(true);
        summary.classList.add('preview-completeness-top');
        sheet.before(summary);
      }
      const create = controls().find(el => el.textContent === 'この内容で書類を作る');
      const actionBar = document.createElement('div');
      actionBar.className = 'preview-create-bar';
      create.before(actionBar);
      if (missing) {
        const warning = document.createElement('p');
        warning.id = 'preview-missing-warning';
        warning.textContent = `未入力が${missing}件あります。すべて入力すると書類を作れます`;
        actionBar.append(warning);
        create.disabled = true;
        create.setAttribute('aria-describedby', warning.id);
      }
      actionBar.append(create);
      create.dataset.route = 'complete';
      create.addEventListener('click', event => {
        event.preventDefault(); event.stopPropagation();
        if (create.disabled || !create.isConnected) return;
        const route = property ? 'property-info' : 'create-document';
        const snapshot = sheet.cloneNode(true);
        renderDocumentGeneration(() => {
          record.generated.unshift({ id: nextHistoryId++, route, createdAt: new Date(), sheet: snapshot });
          delete record.drafts[route];
          for (const draft of Object.values(record.drafts)) {
            if (draft.note) draft.note.before = { note: record.shared.note, noteEdited: record.shared.noteEdited };
          }
          if (property) record.propertyCreated = true; else record.applicationCreated = true;
          record.lastCreatedDocument = property ? 'property' : 'application';
          touchRecord(record); go('complete');
        });
      });
      routeControl('戻って直す', property ? 'property-info' : 'create-document').classList.add('return-button');
    }
  }

  function configurePropertyNavigation(nav) {
    nav.setAttribute('role', 'navigation');
    nav.setAttribute('aria-label', '下部ナビゲーション');
    const active = ['mypage', 'mypage-edit'].includes(currentRoute) ? 'mypage' : currentRoute === 'consultation' ? 'consultation' : 'properties';
    ['properties', 'consultation', 'mypage'].forEach((route, index) => {
      const item = nav.children[index];
      const link = document.createElement('a');
      link.setAttribute('style', item.getAttribute('style') + ';text-decoration:none;min-height:58px');
      link.href = '#' + route;
      const label = document.createElement('span'); label.className = 'property-navigation-label'; label.textContent = ['物件一覧', '相談先', 'マイページ'][index];
      link.append(lineIcon(['home', 'chat', 'person'][index]), label);
      if (route === active) link.setAttribute('aria-current', 'page');
      item.replaceWith(link);
    });
  }

  function renderAuthCallback() {
    const screen = app.firstElementChild;
    screen.prepend(document.querySelector('.site-brand .brand-lockup').cloneNode(true));
    const message = screen.querySelector('[role="status"]');
    const params = new URLSearchParams(currentRoute.split('?')[1]);
    if (params.get('error') === '1') {
      message.textContent = 'ログインできませんでした。もう一度お試しください';
      const back = document.createElement('button');
      back.className = 'primary-button return-button';
      back.textContent = 'トップに戻る';
      back.dataset.route = 'top';
      message.after(back);
      return;
    }
    const spinner = lineIcon('spinner', 32);
    spinner.classList.add('button-spinner');
    message.prepend(spinner);
    motionLater(() => {
      enteringHome = profileRegistered;
      location.replace(profileRegistered ? '#properties' : '#profile');
    }, 800);
  }

  function configureScreen() {
    switch (currentRoute) {
      case 'top':
        app.querySelector('.landing-steps').before(preparationSteps());
        routeControl('はじめる（新規登録）', 'register');
        routeControl('ログインはこちら', 'login'); break;
      case 'login':
        routeControl('ログイン', 'auth-callback').addEventListener('click', () => {
          accountEmail = emailKey(app.querySelector('[name="email"]').value);
        });
        routeControl('新規登録はこちら', 'register'); break;
      case 'register':
        routeControl('次へ', 'auth-callback').addEventListener('click', () => {
          accountEmail = emailKey(app.querySelector('[name="email"]').value);
          deletedEmails.delete(accountEmail);
          profileRegistered = false;
        });
        routeControl('ログインはこちら', 'login'); break;
      case 'profile':
        routeControl('登録して始める', 'properties').addEventListener('click', event => {
          event.preventDefault(); event.stopPropagation();
          submitWithFeedback(event.currentTarget, 600, '登録しています', () => { saveApplicant(); enteringHome = true; go('properties'); });
        }); break;
      case 'property-edit':
        configurePropertyEdit(workingRecord());
        break;
      case 'property-register':
        configurePropertyPhoto(app.querySelector('form'));
        break;
      case 'properties': {
        routeControl('物件を追加する', 'property-register');
        configurePropertyNavigation(app.querySelector('.property-navigation'));
        break;
      }
      case 'property':
        routeControl('結果を見る', 'result');
        routeControl('チェックリストを見る', 'documents');
        routeControl('次へ：登記事項証明書を取る', 'document-guide'); break;
      case 'analyzing': break;
      case 'result':
        routeControl('必要な書類を見る', 'documents');
        routeControl('相談先を見る', 'consultation/result'); break;
      case 'documents': {
        routeControl('書類を作る', 'create-document');
        const template = document.getElementById('screen-properties');
        const nav = template.content.querySelector('.property-navigation').cloneNode(true);
        configurePropertyNavigation(nav);
        app.firstElementChild.append(nav);
        break;
      }
      case 'document-guide':
      case 'document-guide/tax':
      case 'document-guide/identity':
      case 'document-guide/map':
      case 'document-guide/inheritance': {
        break;
      }
      case 'create-document':
        routeControl('プレビューを見る', 'preview');
        break;
      case 'preview':
        routeControl('この内容で書類を作る', 'complete'); break;
      case 'complete':
        routeControl('チェックリストに戻る', 'documents').classList.add('return-button');
        routeControl('物件一覧を見る', 'properties'); break;
      case 'consultation/result':
      case 'consultation/property':
      case 'consultation':
        routeControl('状況の整理に戻る', 'result').classList.add('return-button'); break;
      case 'mypage':
        if (showMypageSaved) {
          const status = app.querySelector('#mypage-save-status');
          status.textContent = '保存しました';
          status.hidden = false;
          showMypageSaved = false;
        }
        routeControl('本人情報を編集する', 'mypage-edit'); break;
      case 'mypage-edit':
        routeControl('保存する', 'mypage').addEventListener('click', () => { saveApplicant(); showMypageSaved = true; });
        routeControl('キャンセル', 'mypage'); break;
      case 'unsupported':
        routeControl('物件一覧に戻る', 'properties').classList.add('return-button');
        routeControl('所在地を入れ直す', 'property-register'); break;
    }
  }

  function finishStandardPresentation(base) {
    if (['top', 'properties', 'property'].includes(base)) return;
    const screen = app.firstElementChild; screen.classList.add('standard-screen');
    if (base === 'mypage') {
      const list = screen.querySelector('.mypage-details'); list.classList.add('common-data-list');
      list.querySelectorAll(':scope > div').forEach(row => {
        row.classList.add('common-data-row'); row.querySelector('dt').classList.add('common-data-label'); row.querySelector('dd').classList.add('common-data-value');

      });
    }
    screen.querySelectorAll('.property-back').forEach(back => {
      const label = back.textContent.replace(/^[‹\s]+/, '').trim();
      back.classList.add('icon-link'); back.replaceChildren(lineIcon('back'), document.createTextNode(label));
    });
    screen.querySelectorAll('[style]').forEach(node => {
      if (node.closest('svg, .application-sheet, .mypage-details, .consultation-list, .brand-wordmark') || node.matches('button, a, input, textarea, select, .status-label, .document-group-heading')) return;
      const size = parseFloat(node.style.fontSize);
      if (size >= 20) node.classList.add('common-screen-title');
      else if (size >= 18) node.classList.add('common-section-title');
      else if (size >= 16) node.classList.add('common-body-copy');
      else if (size > 0) node.classList.add('common-support-copy');
      if (['rgb(0, 0, 0)', 'rgb(17, 17, 17)', 'rgb(34, 34, 34)'].includes(node.style.color)) node.classList.add('common-ink');
      if (node.tagName === 'DIV' && node.style.borderStyle === 'solid' && node.style.borderRadius) node.classList.add('common-surface');
    });
  }

  function render() {
    motionTimers.forEach(clearTimeout); motionTimers.clear(); motionFinishes.clear();
    workingRecord().answers = { ...answers };
    if (workingRecord().completed && progressFor(workingRecord()).count < progressFor(workingRecord()).total) workingRecord().completed = false;
    rememberFields();
    currentRoute = location.hash.slice(1) || 'top';
    if (currentRoute === 'hearing') currentRoute = 'hearing/inheritance';
    let base = currentRoute === 'hearing/confirm' ? 'hearing-confirm' : currentRoute.startsWith('hearing/') ? 'hearing' : currentRoute.startsWith('document-guide/') ? 'document-guide' : ['consultation/result', 'consultation/property'].includes(currentRoute) ? 'consultation' : currentRoute;
    if (currentRoute.startsWith('auth-callback?')) base = 'auth-callback';
    if (currentRoute === 'property-edit') base = 'property-register';
    if ((base === 'confirmed-answers' && !workingRecord().confirmedAnswers) || (base === 'submission' && !workingRecord().completed)) {
      currentRoute = base = activeRecord ? 'property' : 'properties';
      history.replaceState(null, '', '#' + base);
    }
    let entry;
    if (currentRoute.startsWith('document-history/')) {
      entry = workingRecord().generated.find(item => currentRoute === 'document-history/' + item.id);
      base = entry ? 'history-preview' : 'document-history';
    }
    const propertyPage = ['confirmed-answers', 'document-history', 'history-preview', 'submission'].includes(base);
    let template = document.getElementById('screen-' + (propertyPage ? 'hearing-confirm' : base));
    if (!template || (base === 'hearing' && !steps.includes(currentRoute.split('/')[1])) || (base === 'document-guide' && !documentGuides.has(currentRoute))) {
      currentRoute = 'top'; base = 'top'; template = document.getElementById('screen-top');
      history.replaceState(null, '', '#top');
    }
    if (hearingEdit && (hearingEdit.route !== currentRoute || hearingEdit.recordId !== workingRecord().id)) hearingEdit = null;
    document.querySelectorAll('dialog').forEach(el => el.remove());
    const authenticated = !['top', 'login', 'register', 'auth-callback', 'profile'].includes(base);
    document.body.classList.toggle('is-authenticated', authenticated);
    document.body.classList.toggle('is-top', base === 'top');
    document.querySelector('.site-sidebar').hidden = !authenticated;
    document.querySelector('.site-header nav').hidden = !authenticated;
    document.querySelectorAll('.site-brand, .sidebar-brand').forEach(logo => {
      logo.href = authenticated ? '#properties' : '#top';
      logo.setAttribute('aria-label', authenticated ? 'Akiya Compass 物件一覧' : 'Akiya Compass トップ');
    });
    const activeNav = ['mypage', 'mypage-edit'].includes(base) ? 'mypage' : currentRoute === 'consultation' ? 'consultation' : 'properties';
    document.querySelectorAll('.site-header nav a, .site-sidebar nav a').forEach(link => {
      if (link.hash === '#' + activeNav) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    document.querySelectorAll('.site-sidebar nav a').forEach((link, index) => {
      link.querySelector('svg')?.remove(); link.prepend(lineIcon(['home', 'chat', 'person'][index]));
    });
    document.querySelector('.sidebar-applicant-name').textContent = applicant.name;
    document.querySelector('.sidebar-applicant-address').textContent = applicant.address;
    const mobileTabSwitch = matchMedia('(width < 900px)').matches &&
      ['properties', 'consultation', 'mypage'].includes(currentRoute) &&
      app.querySelector('.property-navigation');
    app.replaceChildren(template.content.cloneNode(true));
    const screen = app.firstElementChild;
    if (!mobileTabSwitch && !reducedMotion()) screen.classList.add('screen-enter');
    if (base === 'properties' && enteringHome) screen.classList.add('is-auth-entry');
    enteringHome = false;
    screen.classList.add('screen');
    screen.classList.add('screen--' + base);
    if (currentRoute === 'property-edit') screen.classList.add('screen--property-edit');
    const propertyHeader = screen.querySelector('.property-header');
    const propertyName = propertyHeader?.querySelector('b');
    if (propertyName && propertyHeader.textContent.startsWith('物件')) {
      if (workingRecord().city) propertyName.textContent = workingRecord().name;
      const span = propertyHeader.firstElementChild;
      const back = document.createElement('a');
      back.className = 'property-back'; back.href = '#properties'; back.textContent = '‹ 物件一覧';
      span.replaceWith(back);
    }
    if (base === 'hearing') renderHearing(steps.indexOf(currentRoute.split('/')[1]));
    else { configureScreen(); restoreFields(); }
    configureFeatures(base, entry);
    if (propertyName && ['documents', 'result', 'hearing-confirm'].includes(base)) {
      propertyName.className = 'screen-property-name';
      screen.querySelector('.screen-content').firstElementChild.after(propertyName);
    }
    if (authenticated && base !== 'property-register' && !propertyPage && !screen.querySelector('.property-navigation')) {
      const nav = document.getElementById('screen-properties').content.querySelector('.property-navigation').cloneNode(true);
      configurePropertyNavigation(nav); screen.append(nav);
    }
    // The original export used unlabeled login controls and decorative status bars.
    app.querySelectorAll('input, textarea').forEach((el, index) => {
      if (!el.closest('label') && !el.labels?.length) el.setAttribute('aria-label', el.placeholder || `入力欄 ${index + 1}`);
    });
    if (base !== 'property-register') app.querySelectorAll('button').forEach(el => { el.type = 'button'; });
    document.querySelectorAll('#app button, .detail-secondary, .document-action, .top-web-action, .property-navigation a, .site-header nav a, .site-sidebar nav a').forEach(el => {
      el.classList.add('button-like');
      if (!el.matches('.danger-button, .property-add-button') && (el.classList.contains('primary-button') || el.style.backgroundColor === 'rgb(12, 68, 124)')) el.classList.add('hover-primary');
    });
    app.querySelectorAll('button:not(.primary-button, .hover-primary, .danger-button, .account-delete-link, .property-add-button, .property-menu-toggle, .property-delete, .property-rename, .document-info-button, .answer-option, .submission-document, .attention-text), .detail-secondary, .top-web-secondary').forEach(el => {
      if (!el.closest('.property-options')) el.classList.add('secondary-button');
    });
    finishStandardPresentation(base);
    configureFormValidation(base);
    document.title = (base === 'hearing' ? 'ヒアリング：' + labels[steps.indexOf(currentRoute.split('/')[1])] : base === 'document-guide' ? documentGuides.get(currentRoute).name + 'の取り方' : base === 'property-register' || propertyPage ? screen.querySelector('h1').textContent : template.dataset.title.replace(/^S\S+\s/, '')) + ' | Akiya Compass';
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }

  // Touch browsers may defer :active until the tap ends.
  app.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    const tab = matchMedia('(width < 600px)').matches && event.target.closest('.property-navigation > a:not([aria-current])');
    const action = tab || event.target.closest('.secondary-button:not(.draft-delete), .draft-resume, .draft-cancel, .landing-mobile-login, a.property-back, a.icon-link, a.history-card, .consultation-toggle, a.back-link:not(.municipal-link), .return-button, .document-action, .document-info-button, .submission-link, button.submission-document, .property-menu-toggle--completed, .property-card-body--completed .property-card-main');
    if (!action) return;
    action.setPointerCapture(event.pointerId);
    action.classList.add('is-pressed');
    action.addEventListener('lostpointercapture', () => action.classList.remove('is-pressed'), { once: true });
  });
  app.addEventListener('click', event => {
    if (event.target.closest('.answer-option')) touchRecord(activeRecord);
    const target = event.target.closest('[data-route]');
    if (target && !target.disabled) { event.preventDefault(); go(target.dataset.route); }
  });
  ['input', 'change'].forEach(type => app.addEventListener(type, () => { if (currentRoute.startsWith('hearing/') || ['create-document', 'property-info'].includes(currentRoute)) touchRecord(activeRecord); }));
  document.addEventListener('click', event => {
    if (!event.target.closest('.property-menu, .property-menu-toggle')) closePropertyMenus();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closePropertyMenus(); });
  window.addEventListener('hashchange', render);
  render();
})();
