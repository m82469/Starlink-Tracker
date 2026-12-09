import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export const LANGS = [
  { code: 'ru', label: 'Русский', short: 'RU', locale: 'ru-RU' },
  { code: 'en', label: 'English', short: 'EN', locale: 'en-US' },
  { code: 'es', label: 'Español', short: 'ES', locale: 'es-ES' },
  { code: 'de', label: 'Deutsch', short: 'DE', locale: 'de-DE' },
  { code: 'fr', label: 'Français', short: 'FR', locale: 'fr-FR' },
  { code: 'pt', label: 'Português', short: 'PT', locale: 'pt-BR' },
  { code: 'zh', label: '中文', short: '中文', locale: 'zh-CN' },
  { code: 'ja', label: '日本語', short: '日本', locale: 'ja-JP' },
];

// Порядок значений: ru, en, es, de, fr, pt, zh, ja
const T = {
  'nav.tracker': ['Трекер', 'Tracker', 'Rastreador', 'Tracker', 'Suivi', 'Rastreador', '追踪', 'トラッカー'],
  'nav.sky': ['Над вами', 'Above you', 'Sobre ti', 'Über dir', 'Au-dessus', 'Acima de você', '头顶', '頭上'],
  'nav.stats': ['Созвездие', 'Constellation', 'Constelación', 'Konstellation', 'Constellation', 'Constelação', '星座', 'コンステレーション'],
  'nav.live': ['Данные', 'Live data', 'Datos', 'Live-Daten', 'Données', 'Dados', '实时数据', 'ライブデータ'],
  'nav.how': ['Как это работает', 'How it works', 'Cómo funciona', 'So funktioniert’s', 'Fonctionnement', 'Como funciona', '工作原理', '仕組み'],
  'nav.home': ['На главную', 'Home', 'Inicio', 'Startseite', 'Accueil', 'Início', '首页', 'ホーム'],
  'nav.lang': ['Язык', 'Language', 'Idioma', 'Sprache', 'Langue', 'Idioma', '语言', '言語'],

  'hero.eyebrow': ['Орбита в реальном времени', 'Live orbit', 'Órbita en tiempo real', 'Orbit in Echtzeit', 'Orbite en temps réel', 'Órbita em tempo real', '实时轨道', 'リアルタイム軌道'],
  'hero.title': [
    'активных спутников над Землёй прямо сейчас',
    'active satellites above Earth right now',
    'satélites activos sobre la Tierra ahora mismo',
    'aktive Satelliten gerade über der Erde',
    'satellites actifs au-dessus de la Terre en ce moment',
    'satélites ativos sobre a Terra agora',
    '颗在轨卫星此刻正环绕地球',
    '機の運用中の衛星が今、地球を周回中',
  ],
  'g.title': ['Созвездия', 'Constellations', 'Constelaciones', 'Konstellationen', 'Constellations', 'Constelações', '星座', 'コンステレーション'],
  'g.all': ['Все', 'All', 'Todos', 'Alle', 'Tous', 'Todos', '全部', 'すべて'],
  'g.only': ['Только', 'Only', 'Solo', 'Nur', 'Seulement', 'Só', '仅', 'のみ'],
  'g.starlink': ['Starlink', 'Starlink', 'Starlink', 'Starlink', 'Starlink', 'Starlink', '星链 Starlink', 'Starlink'],
  'g.oneweb': ['OneWeb', 'OneWeb', 'OneWeb', 'OneWeb', 'OneWeb', 'OneWeb', 'OneWeb', 'OneWeb'],
  'g.kuiper': ['Amazon Kuiper', 'Amazon Kuiper', 'Amazon Kuiper', 'Amazon Kuiper', 'Amazon Kuiper', 'Amazon Kuiper', '亚马逊 Kuiper', 'Amazon Kuiper'],
  'g.china': ['Китай: Qianfan, Guowang', 'China: Qianfan, Guowang', 'China: Qianfan, Guowang', 'China: Qianfan, Guowang', 'Chine : Qianfan, Guowang', 'China: Qianfan, Guowang', '千帆、国网', '中国：千帆・国網'],
  'g.gnss': ['Навигация: GPS, ГЛОНАСС, Galileo, BeiDou', 'Navigation: GPS, GLONASS, Galileo, BeiDou', 'Navegación: GPS, GLONASS, Galileo, BeiDou', 'Navigation: GPS, GLONASS, Galileo, BeiDou', 'Navigation : GPS, GLONASS, Galileo, BeiDou', 'Navegação: GPS, GLONASS, Galileo, BeiDou', '导航：GPS、格洛纳斯、伽利略、北斗', '測位：GPS・GLONASS・Galileo・北斗'],
  'g.stations': ['Станции: МКС, Тяньгун', 'Stations: ISS, Tiangong', 'Estaciones: ISS, Tiangong', 'Stationen: ISS, Tiangong', 'Stations : ISS, Tiangong', 'Estações: ISS, Tiangong', '空间站：国际空间站、天宫', 'ステーション：ISS・天宮'],
  'g.geo': ['Геостационар (36 000 км)', 'Geostationary (36,000 km)', 'Geoestacionarios (36 000 km)', 'Geostationär (36.000 km)', 'Géostationnaires (36 000 km)', 'Geoestacionários (36 000 km)', '地球静止轨道（3.6万公里）', '静止軌道（36,000 km）'],
  'g.other': ['Остальные: связь, наука, съёмка Земли', 'Everything else: comms, science, Earth imaging', 'Resto: comunicaciones, ciencia, observación', 'Übrige: Kommunikation, Wissenschaft, Erdbeobachtung', 'Autres : télécoms, science, observation', 'Demais: comunicação, ciência, observação', '其他：通信、科学、对地观测', 'その他：通信・科学・地球観測'],
  'g.note': ['Нажмите, чтобы скрыть или показать группу', 'Click to hide or show a group', 'Pulsa para ocultar o mostrar un grupo', 'Klicken zum Aus- oder Einblenden', 'Cliquez pour masquer ou afficher', 'Clique para ocultar ou mostrar', '点击隐藏或显示', 'クリックで表示切替'],
  'g.issBtn': ['Где сейчас МКС?', 'Where is the ISS now?', '¿Dónde está la ISS?', 'Wo ist die ISS?', 'Où est l’ISS ?', 'Onde está a ISS?', '国际空间站在哪？', 'ISSは今どこ？'],
  'card.share': ['Скопировать ссылку', 'Copy link', 'Copiar enlace', 'Link kopieren', 'Copier le lien', 'Copiar link', '复制链接', 'リンクをコピー'],
  'card.copied': ['Ссылка скопирована', 'Link copied', 'Enlace copiado', 'Link kopiert', 'Lien copié', 'Link copiado', '已复制', 'コピーしました'],
  'card.orbitGeo': ['Висит над одной точкой экватора', 'Hovers over one point on the equator', 'Fijo sobre un punto del ecuador', 'Steht über einem Punkt am Äquator', 'Fixe au-dessus de l’équateur', 'Fixo sobre um ponto do equador', '悬停在赤道上方一点', '赤道上の一点に静止'],
  'stats.groups': ['Кто летает над Землёй', 'Who is flying over Earth', 'Quién vuela sobre la Tierra', 'Wer über der Erde fliegt', 'Qui survole la Terre', 'Quem voa sobre a Terra', '谁在地球上空飞行', '地球の上を飛ぶのは'],
  'stats.groupsNote': ['Все активные аппараты в каталоге по группам. Starlink — больше половины всего, что работает на орбите.', 'All active spacecraft in the catalog, by group. Starlink is more than half of everything working in orbit.', 'Todas las naves activas del catálogo por grupo. Starlink es más de la mitad de todo lo que opera en órbita.', 'Alle aktiven Objekte im Katalog nach Gruppe. Starlink ist mehr als die Hälfte von allem, was im Orbit arbeitet.', 'Tous les satellites actifs du catalogue par groupe. Starlink représente plus de la moitié de tout ce qui fonctionne en orbite.', 'Todas as naves ativas do catálogo por grupo. A Starlink é mais da metade de tudo o que opera em órbita.', '目录中所有在轨卫星按类别统计。星链占在轨工作卫星的一半以上。', 'カタログ上の運用中の衛星をグループ別に。Starlinkは軌道上で稼働する衛星の半分以上。'],
  'stats.total': ['активных аппаратов всего', 'active spacecraft in total', 'naves activas en total', 'aktive Objekte insgesamt', 'satellites actifs au total', 'naves ativas no total', '颗在轨卫星总数', '運用中の衛星の総数'],
  'stats.starlinkNote': ['Ниже — разбор Starlink, самой большой группировки.', 'Below is a breakdown of Starlink, the largest constellation.', 'Abajo, el desglose de Starlink, la mayor constelación.', 'Unten: Starlink im Detail, die größte Konstellation.', 'Ci-dessous : Starlink, la plus grande constellation.', 'Abaixo, o detalhamento da Starlink, a maior constelação.', '下面是最大星座星链的详细数据。', '以下は最大のコンステレーション、Starlinkの内訳。'],
  'hero.lead': [
    'Каждая точка — настоящий аппарат. Позиции считаются моделью SGP4 по свежим орбитальным данным прямо в вашем браузере. Кликните по точке, Ctrl + колесо — приблизиться к Земле вплоть до улиц.',
    'Every dot is a real spacecraft. Positions are computed with the SGP4 model from fresh orbital data, right in your browser. Click a dot; Ctrl + scroll zooms all the way down to street level.',
    'Cada punto es una nave real. Las posiciones se calculan con el modelo SGP4 a partir de datos orbitales recientes, en tu navegador. Haz clic en un punto; Ctrl + rueda acerca hasta nivel de calle.',
    'Jeder Punkt ist ein echtes Raumfahrzeug. Die Positionen berechnet das SGP4-Modell aus aktuellen Bahndaten direkt im Browser. Klicke auf einen Punkt; Strg + Mausrad zoomt bis auf Straßenebene.',
    'Chaque point est un vrai satellite. Les positions sont calculées par le modèle SGP4 à partir de données orbitales récentes, dans votre navigateur. Cliquez sur un point ; Ctrl + molette zoome jusqu’aux rues.',
    'Cada ponto é uma nave real. As posições são calculadas pelo modelo SGP4 com dados orbitais recentes, no seu navegador. Clique num ponto; Ctrl + roda aproxima até o nível da rua.',
    '每个点都是一颗真实的卫星。位置由 SGP4 模型根据最新轨道数据在浏览器中实时计算。点击任意一点；Ctrl + 滚轮可放大到街道级别。',
    'すべての点が実在の衛星です。最新の軌道データからSGP4モデルでブラウザ内で位置を計算しています。点をクリック、Ctrl+ホイールで街並みまでズームできます。',
  ],
  'hero.cta1': ['Что пролетает надо мной', 'What’s flying over me', 'Qué pasa sobre mí', 'Was fliegt über mir', 'Ce qui passe au-dessus de moi', 'O que passa sobre mim', '我头顶上有什么', '頭上を飛ぶ衛星'],
  'hero.cta2': ['Как это устроено', 'How it works', 'Cómo funciona', 'Wie es funktioniert', 'Comment ça marche', 'Como funciona', '工作原理', '仕組み'],
  'hero.search': ['Спутник или NORAD: ISS, STARLINK-1008, 25544', 'Satellite or NORAD: ISS, STARLINK-1008, 25544', 'Satélite o NORAD: ISS, STARLINK-1008', 'Satellit oder NORAD: ISS, STARLINK-1008', 'Satellite ou NORAD : ISS, STARLINK-1008', 'Satélite ou NORAD: ISS, STARLINK-1008', '搜索卫星：STARLINK-1008', '衛星を検索：STARLINK-1008'],
  'hero.lit': ['на солнечной стороне', 'in sunlight', 'iluminado', 'im Sonnenlicht', 'au soleil', 'iluminado', '受阳光照射', '日照中'],
  'hero.dark': ['в тени Земли', 'in Earth’s shadow', 'en la sombra', 'im Erdschatten', 'dans l’ombre', 'na sombra da Terra', '在地球阴影中', '地球の影'],
  'hero.tip': ['Кликните по точке, чтобы выбрать спутник · Ctrl + колесо — зум · двойной клик — ближе', 'Click a dot to select · Ctrl + scroll to zoom · double-click to dive in', 'Clic para elegir · Ctrl + rueda para zoom · doble clic para acercar', 'Punkt anklicken · Strg + Mausrad zoomt · Doppelklick nähert', 'Cliquez pour choisir · Ctrl + molette pour zoomer · double-clic pour approcher', 'Clique para escolher · Ctrl + roda para zoom · duplo clique aproxima', '点击选择卫星 · Ctrl+滚轮缩放 · 双击拉近', 'クリックで選択・Ctrl+ホイールでズーム・ダブルクリックで接近'],
  'hero.loading': ['Загружаем орбитальные данные…', 'Loading orbital data…', 'Cargando datos orbitales…', 'Bahndaten werden geladen…', 'Chargement des données orbitales…', 'Carregando dados orbitais…', '正在加载轨道数据…', '軌道データを読み込み中…'],
  'hero.error': ['Не удалось получить данные. Обновите страницу.', 'Could not load data. Please reload.', 'No se pudieron cargar los datos.', 'Daten konnten nicht geladen werden.', 'Impossible de charger les données.', 'Não foi possível carregar os dados.', '无法加载数据，请刷新。', 'データを取得できませんでした。'],
  'hero.now': ['Сейчас', 'Now', 'Ahora', 'Jetzt', 'Maintenant', 'Agora', '现在', '現在'],
  'hero.pause': ['Пауза', 'Pause', 'Pausa', 'Pause', 'Pause', 'Pausa', '暂停', '一時停止'],
  'hero.zoomIn': ['Приблизить', 'Zoom in', 'Acercar', 'Vergrößern', 'Zoomer', 'Aproximar', '放大', '拡大'],
  'hero.zoomOut': ['Отдалить', 'Zoom out', 'Alejar', 'Verkleinern', 'Dézoomer', 'Afastar', '缩小', '縮小'],
  'hero.speed': ['Скорость времени', 'Time speed', 'Velocidad del tiempo', 'Zeitraffer', 'Vitesse du temps', 'Velocidade do tempo', '时间速度', '時間の速さ'],
  'hero.followNote': ['3D-модель: {m} · реальный размах ≈ {s} м. Увеличена, чтобы её было видно рядом с Землёй; панели поворачиваются к Солнцу', '3D model: {m} · real span ≈ {s} m. Scaled up to be visible next to Earth; solar arrays track the Sun', 'Modelo 3D: {m} · envergadura real ≈ {s} m. Ampliado para verse junto a la Tierra; los paneles siguen al Sol', '3D-Modell: {m} · reale Spannweite ≈ {s} m. Vergrößert, damit es neben der Erde sichtbar ist; Solarpaneele folgen der Sonne', 'Modèle 3D : {m} · envergure réelle ≈ {s} m. Agrandi pour être visible près de la Terre ; les panneaux suivent le Soleil', 'Modelo 3D: {m} · envergadura real ≈ {s} m. Ampliado para ficar visível perto da Terra; os painéis seguem o Sol', '3D 模型：{m} · 实际翼展约 {s} 米。已放大以便在地球旁可见；太阳翼跟踪太阳', '3Dモデル：{m}・実際の幅 約{s} m。地球の横で見えるよう拡大、太陽電池パドルは太陽を追尾'],
  'model.starlink': ['Starlink V2 mini', 'Starlink V2 mini', 'Starlink V2 mini', 'Starlink V2 mini', 'Starlink V2 mini', 'Starlink V2 mini', 'Starlink V2 mini', 'Starlink V2 mini'],
  'model.iss': ['МКС', 'ISS', 'ISS', 'ISS', 'ISS', 'ISS', '国际空间站', 'ISS'],
  'model.css': ['станция «Тяньгун»', 'Tiangong station', 'estación Tiangong', 'Station Tiangong', 'station Tiangong', 'estação Tiangong', '天宫空间站', '天宮宇宙ステーション'],
  'model.hubble': ['телескоп «Хаббл»', 'Hubble Space Telescope', 'telescopio Hubble', 'Hubble-Teleskop', 'télescope Hubble', 'telescópio Hubble', '哈勃望远镜', 'ハッブル宇宙望遠鏡'],
  'model.gnss': ['навигационный спутник', 'navigation satellite', 'satélite de navegación', 'Navigationssatellit', 'satellite de navigation', 'satélite de navegação', '导航卫星', '測位衛星'],
  'model.geo': ['геостационарный спутник связи', 'geostationary comsat', 'satélite geoestacionario', 'geostationärer Kommunikationssatellit', 'satellite géostationnaire', 'satélite geoestacionário', '地球静止通信卫星', '静止通信衛星'],
  'model.oneweb': ['OneWeb', 'OneWeb', 'OneWeb', 'OneWeb', 'OneWeb', 'OneWeb', 'OneWeb', 'OneWeb'],
  'model.kuiper': ['Amazon Kuiper', 'Amazon Kuiper', 'Amazon Kuiper', 'Amazon Kuiper', 'Amazon Kuiper', 'Amazon Kuiper', 'Amazon Kuiper', 'Amazon Kuiper'],
  'model.china': ['спутник Qianfan / Guowang', 'Qianfan / Guowang satellite', 'satélite Qianfan / Guowang', 'Qianfan/Guowang-Satellit', 'satellite Qianfan / Guowang', 'satélite Qianfan / Guowang', '千帆/国网卫星', '千帆／国網衛星'],
  'model.cubesat': ['кубсат 3U', '3U CubeSat', 'CubeSat 3U', '3U-CubeSat', 'CubeSat 3U', 'CubeSat 3U', '3U 立方星', '3U キューブサット'],
  'model.generic': ['типовой малый спутник', 'typical small satellite', 'satélite pequeño típico', 'typischer Kleinsatellit', 'petit satellite type', 'satélite pequeno típico', '典型小卫星', '一般的な小型衛星'],
  'layer.label': ['Карта', 'Imagery', 'Mapa', 'Karte', 'Carte', 'Mapa', '底图', '地図'],
  'layer.detail': ['Детальная', 'Detailed', 'Detallado', 'Detail', 'Détaillée', 'Detalhado', '高清', '詳細'],
  'layer.today': ['NASA вчера', 'NASA yesterday', 'NASA ayer', 'NASA gestern', 'NASA hier', 'NASA ontem', 'NASA 昨日', 'NASA 昨日'],
  'layer.base': ['Классика', 'Classic', 'Clásico', 'Klassisch', 'Classique', 'Clássico', '经典', 'クラシック'],

  'card.altitude': ['Высота', 'Altitude', 'Altitud', 'Höhe', 'Altitude', 'Altitude', '高度', '高度'],
  'card.speed': ['Скорость', 'Speed', 'Velocidad', 'Geschw.', 'Vitesse', 'Velocidade', '速度', '速度'],
  'card.lat': ['Широта', 'Latitude', 'Latitud', 'Breite', 'Latitude', 'Latitude', '纬度', '緯度'],
  'card.lon': ['Долгота', 'Longitude', 'Longitud', 'Länge', 'Longitude', 'Longitude', '经度', '経度'],
  'card.period': ['Виток', 'Period', 'Período', 'Umlauf', 'Période', 'Período', '周期', '周期'],
  'card.incl': ['Наклонение', 'Inclination', 'Inclinación', 'Inklination', 'Inclinaison', 'Inclinação', '倾角', '軌道傾斜角'],
  'card.lit': ['Освещён Солнцем', 'In sunlight', 'Iluminado por el Sol', 'Im Sonnenlicht', 'Éclairé par le Soleil', 'Iluminado pelo Sol', '受阳光照射', '日照中'],
  'card.dark': ['В тени Земли', 'In Earth’s shadow', 'En la sombra de la Tierra', 'Im Erdschatten', 'Dans l’ombre de la Terre', 'Na sombra da Terra', '在地球阴影中', '地球の影の中'],
  'card.fly': ['Подлететь к спутнику', 'Fly to satellite', 'Volar al satélite', 'Zum Satelliten fliegen', 'Voler vers le satellite', 'Voar até o satélite', '飞向卫星', '衛星へ飛ぶ'],
  'card.back': ['Вернуться к Земле', 'Back to Earth', 'Volver a la Tierra', 'Zurück zur Erde', 'Retour à la Terre', 'Voltar à Terra', '返回地球', '地球に戻る'],
  'card.foot': ['Запущен в {y} г. · {n} витков в сутки', 'Launched {y} · {n} orbits per day', 'Lanzado en {y} · {n} órbitas al día', 'Gestartet {y} · {n} Umläufe pro Tag', 'Lancé en {y} · {n} orbites par jour', 'Lançado em {y} · {n} órbitas por dia', '{y} 年发射 · 每天 {n} 圈', '{y}年打ち上げ・1日{n}周'],
  'card.close': ['Закрыть', 'Close', 'Cerrar', 'Schließen', 'Fermer', 'Fechar', '关闭', '閉じる'],
  'u.km': ['км', 'km', 'km', 'km', 'km', 'km', '公里', 'km'],
  'u.kmh': ['км/ч', 'km/h', 'km/h', 'km/h', 'km/h', 'km/h', '公里/时', 'km/h'],
  'u.min': ['мин', 'min', 'min', 'min', 'min', 'min', '分钟', '分'],

  'ticker.count': ['{n} аппаратов на орбите', '{n} spacecraft in orbit', '{n} naves en órbita', '{n} Satelliten im Orbit', '{n} satellites en orbite', '{n} naves em órbita', '{n} 颗卫星在轨', '{n}機が軌道上に'],
  'ticker.alt': ['средняя высота {n} км', 'average altitude {n} km', 'altitud media {n} km', 'mittlere Höhe {n} km', 'altitude moyenne {n} km', 'altitude média {n} km', '平均高度 {n} 公里', '平均高度 {n} km'],
  'ticker.speed': ['≈ 27 000 км/ч', '≈ 27,000 km/h', '≈ 27 000 km/h', '≈ 27.000 km/h', '≈ 27 000 km/h', '≈ 27.000 km/h', '约 27000 公里/时', '約27,000 km/h'],
  'ticker.orbit': ['виток за ≈ 95 минут', 'one orbit ≈ 95 min', 'una órbita ≈ 95 min', 'ein Umlauf ≈ 95 min', 'une orbite ≈ 95 min', 'uma órbita ≈ 95 min', '约 95 分钟绕一圈', '1周 約95分'],
  'ticker.sunrise': ['15 рассветов в сутки', '15 sunrises a day', '15 amaneceres al día', '15 Sonnenaufgänge am Tag', '15 levers de soleil par jour', '15 nasceres do sol por dia', '每天 15 次日出', '1日に15回の日の出'],
  'ticker.update': ['данные обновляются каждые 2 часа', 'data refreshed every 2 hours', 'datos actualizados cada 2 horas', 'Daten alle 2 Stunden aktualisiert', 'données mises à jour toutes les 2 h', 'dados atualizados a cada 2 horas', '数据每 2 小时更新', 'データは2時間ごとに更新'],

  'sky.eyebrow': ['02 · Над вами', '02 · Above you', '02 · Sobre ti', '02 · Über dir', '02 · Au-dessus de vous', '02 · Acima de você', '02 · 你的头顶', '02 · あなたの頭上'],
  'sky.title': ['Поднимите голову', 'Look up', 'Mira arriba', 'Schau nach oben', 'Levez les yeux', 'Olhe para cima', '抬头看', '見上げてみよう'],
  'sky.lead': [
    'Прямо сейчас над горизонтом ({p}) — {n} спутников. Подсвеченные голубым отражают солнечный свет на тёмном небе: их видно невооружённым глазом.',
    'Right now there are {n} satellites above the horizon ({p}). The ones glowing blue reflect sunlight against a dark sky — visible to the naked eye.',
    'Ahora mismo hay {n} satélites sobre el horizonte ({p}). Los azules reflejan la luz del Sol en un cielo oscuro: se ven a simple vista.',
    'Gerade sind {n} Satelliten über dem Horizont ({p}). Die blau leuchtenden reflektieren Sonnenlicht vor dunklem Himmel — mit bloßem Auge sichtbar.',
    'En ce moment, {n} satellites sont au-dessus de l’horizon ({p}). Ceux en bleu reflètent le Soleil sur un ciel sombre : visibles à l’œil nu.',
    'Agora há {n} satélites acima do horizonte ({p}). Os azuis refletem a luz do Sol num céu escuro — visíveis a olho nu.',
    '此刻地平线上方（{p}）有 {n} 颗卫星。蓝色高亮的卫星在黑暗天空中反射阳光，肉眼可见。',
    '今、地平線の上（{p}）に{n}機の衛星がいます。青く光るものは暗い空で太陽光を反射し、肉眼で見えます。',
  ],
  'sky.you': ['у вас', 'your location', 'tu ubicación', 'dein Standort', 'votre position', 'sua localização', '你的位置', '現在地'],
  'sky.cityPh': ['Найти свой город…', 'Search your city…', 'Busca tu ciudad…', 'Deine Stadt suchen…', 'Chercher votre ville…', 'Busque sua cidade…', '搜索你的城市…', '都市を検索…'],
  'sky.cityNone': ['Ничего не найдено', 'Nothing found', 'Sin resultados', 'Nichts gefunden', 'Aucun résultat', 'Nada encontrado', '未找到', '見つかりません'],
  'sky.locate': ['Моё местоположение', 'My location', 'Mi ubicación', 'Mein Standort', 'Ma position', 'Minha localização', '我的位置', '現在地'],
  'sky.noGeo': ['Браузер не умеет определять местоположение', 'Geolocation is not supported', 'Geolocalización no disponible', 'Standortbestimmung nicht verfügbar', 'Géolocalisation indisponible', 'Geolocalização indisponível', '浏览器不支持定位', '位置情報に非対応です'],
  'sky.geoDenied': ['Доступ к геолокации не дан — выберите город', 'Location access denied — pick a city', 'Acceso denegado — elige una ciudad', 'Zugriff verweigert — wähle eine Stadt', 'Accès refusé — choisissez une ville', 'Acesso negado — escolha uma cidade', '未授权定位，请选择城市', '許可されませんでした。都市を選んでください'],
  'sky.caption': ['Центр — зенит · край — горизонт', 'Center = zenith · edge = horizon', 'Centro = cenit · borde = horizonte', 'Mitte = Zenit · Rand = Horizont', 'Centre = zénith · bord = horizon', 'Centro = zênite · borda = horizonte', '中心为天顶 · 边缘为地平线', '中心＝天頂・外周＝地平線'],
  'sky.above': ['над горизонтом', 'above horizon', 'sobre el horizonte', 'über dem Horizont', 'au-dessus de l’horizon', 'acima do horizonte', '地平线以上', '地平線上'],
  'sky.eye': ['видно глазом', 'naked-eye visible', 'visibles a simple vista', 'mit bloßem Auge', 'visibles à l’œil nu', 'visíveis a olho nu', '肉眼可见', '肉眼で見える'],
  'sky.sun': ['Солнце над горизонтом', 'Sun elevation', 'Altura del Sol', 'Sonnenhöhe', 'Hauteur du Soleil', 'Altura do Sol', '太阳高度角', '太陽高度'],
  'sky.bright': [
    'Сейчас светло: спутники видны только в сумерках и ночью, когда небо тёмное, а они сами ещё в лучах Солнца. Попробуйте ускорить время в трекере ↑',
    'It’s daytime: satellites are visible only at dusk and night, when the sky is dark but they are still sunlit. Try speeding up time in the tracker ↑',
    'Es de día: los satélites solo se ven al anochecer, con el cielo oscuro y ellos aún al sol. Acelera el tiempo en el rastreador ↑',
    'Es ist hell: Satelliten sieht man nur in der Dämmerung, wenn der Himmel dunkel ist, sie aber noch im Sonnenlicht sind. Beschleunige die Zeit im Tracker ↑',
    'Il fait jour : les satellites ne sont visibles qu’au crépuscule, ciel sombre mais eux encore au soleil. Accélérez le temps ↑',
    'Está claro: os satélites só são visíveis no crepúsculo, com céu escuro e eles ainda ao sol. Acelere o tempo no rastreador ↑',
    '现在是白天：只有在黄昏和夜晚、天空已暗而卫星仍被阳光照亮时才能看到。试试在追踪器中加速时间 ↑',
    '今は昼間です。空が暗く衛星がまだ日光を受けている薄明・夜にだけ見えます。トラッカーで時間を早送りしてみて ↑',
  ],
  'sky.colSat': ['Спутник', 'Satellite', 'Satélite', 'Satellit', 'Satellite', 'Satélite', '卫星', '衛星'],
  'sky.colEl': ['Высота', 'Elev.', 'Elev.', 'Höhe', 'Élév.', 'Elev.', '仰角', '仰角'],
  'sky.colAz': ['Азимут', 'Azimuth', 'Azimut', 'Azimut', 'Azimut', 'Azimute', '方位角', '方位角'],
  'sky.colRange': ['Дальность', 'Range', 'Distancia', 'Entfernung', 'Distance', 'Distância', '距离', '距離'],
  'compass': ['С,СВ,В,ЮВ,Ю,ЮЗ,З,СЗ', 'N,NE,E,SE,S,SW,W,NW', 'N,NE,E,SE,S,SO,O,NO', 'N,NO,O,SO,S,SW,W,NW', 'N,NE,E,SE,S,SO,O,NO', 'N,NE,L,SE,S,SO,O,NO', '北,东北,东,东南,南,西南,西,西北', '北,北東,東,南東,南,南西,西,北西'],

  'stats.eyebrow': ['03 · Созвездие', '03 · Constellation', '03 · Constelación', '03 · Konstellation', '03 · Constellation', '03 · Constelação', '03 · 星座', '03 · コンステレーション'],
  'stats.title': ['Крупнейшая группировка в истории', 'The largest constellation ever', 'La mayor constelación de la historia', 'Die größte Konstellation aller Zeiten', 'La plus grande constellation de l’histoire', 'A maior constelação da história', '史上最大的卫星星座', '史上最大のコンステレーション'],
  'stats.lead': [
    'Больше половины всех работающих спутников на орбите — это Starlink. Цифры ниже посчитаны из тех же данных, что вы видите на глобусе.',
    'More than half of all active satellites in orbit are Starlink. The numbers below come from the same data you see on the globe.',
    'Más de la mitad de los satélites activos en órbita son Starlink. Las cifras salen de los mismos datos del globo.',
    'Mehr als die Hälfte aller aktiven Satelliten sind Starlink. Die Zahlen stammen aus denselben Daten wie der Globus.',
    'Plus de la moitié des satellites actifs en orbite sont des Starlink. Les chiffres viennent des mêmes données que le globe.',
    'Mais da metade dos satélites ativos em órbita são Starlink. Os números vêm dos mesmos dados do globo.',
    '在轨活跃卫星中超过一半是星链。以下数字来自与地球仪相同的数据。',
    '稼働中の衛星の半数以上がStarlinkです。以下の数値は地球儀と同じデータから算出しています。',
  ],
  'stats.count': ['аппаратов в каталоге', 'spacecraft in the catalog', 'naves en el catálogo', 'Objekte im Katalog', 'satellites au catalogue', 'naves no catálogo', '目录中的卫星', 'カタログ上の機体'],
  'stats.alt': ['км — средняя высота орбиты', 'km — average orbit altitude', 'km — altitud orbital media', 'km — mittlere Bahnhöhe', 'km — altitude moyenne', 'km — altitude orbital média', '公里 — 平均轨道高度', 'km — 平均軌道高度'],
  'stats.speed': ['км/с — орбитальная скорость', 'km/s — orbital speed', 'km/s — velocidad orbital', 'km/s — Bahngeschwindigkeit', 'km/s — vitesse orbitale', 'km/s — velocidade orbital', '公里/秒 — 轨道速度', 'km/s — 軌道速度'],
  'stats.years': ['лет непрерывных запусков', 'years of continuous launches', 'años de lanzamientos', 'Jahre Dauerstarts', 'ans de lancements', 'anos de lançamentos', '年持续发射', '年間の連続打ち上げ'],
  'stats.byYear': ['Запуски по годам', 'Launches by year', 'Lanzamientos por año', 'Starts pro Jahr', 'Lancements par année', 'Lançamentos por ano', '按年份发射', '年別打ち上げ'],
  'stats.byYearNote': ['Сколько из летающих сейчас аппаратов выведено в каждом году', 'How many of today’s satellites were launched each year', 'Cuántos de los satélites actuales se lanzaron cada año', 'Wie viele der heutigen Satelliten pro Jahr gestartet wurden', 'Combien des satellites actuels ont été lancés chaque année', 'Quantos dos satélites atuais foram lançados por ano', '当前在轨卫星按发射年份统计', '現在の衛星が各年に何機打ち上げられたか'],
  'stats.altTitle': ['Высота орбит', 'Orbit altitudes', 'Altitudes orbitales', 'Bahnhöhen', 'Altitudes des orbites', 'Altitudes orbitais', '轨道高度', '軌道高度'],
  'stats.altNote': ['Новые спутники поднимаются с ~300 км на рабочие ~550 км, отслужившие — снижаются и сгорают', 'New satellites climb from ~300 km to ~550 km; retired ones lower and burn up', 'Los nuevos suben de ~300 a ~550 km; los retirados bajan y se desintegran', 'Neue steigen von ~300 auf ~550 km; ausgediente sinken und verglühen', 'Les nouveaux montent de ~300 à ~550 km ; les anciens descendent et brûlent', 'Os novos sobem de ~300 a ~550 km; os aposentados descem e queimam', '新卫星从约 300 公里升至约 550 公里，退役卫星降轨烧毁', '新しい衛星は約300kmから約550kmへ上昇し、退役機は降下して燃え尽きる'],
  'stats.shells': ['Оболочки по наклонению', 'Shells by inclination', 'Capas por inclinación', 'Schalen nach Inklination', 'Couches par inclinaison', 'Camadas por inclinação', '按倾角划分的壳层', '傾斜角別シェル'],
  'stats.shellsNote': ['Наклонение орбиты задаёт, до каких широт спутник долетает', 'Inclination sets how far north and south a satellite reaches', 'La inclinación define hasta qué latitudes llega', 'Die Inklination bestimmt die erreichten Breiten', 'L’inclinaison fixe les latitudes atteintes', 'A inclinação define até que latitudes chega', '倾角决定卫星能到达的纬度', '傾斜角で到達できる緯度が決まる'],
  'shell.sso': ['97,6° · полярная (SSO)', '97.6° · polar (SSO)', '97,6° · polar (SSO)', '97,6° · polar (SSO)', '97,6° · polaire (SSO)', '97,6° · polar (SSO)', '97.6° · 极地（SSO）', '97.6°・極軌道（SSO）'],
  'shell.70': ['70° · высокоширотная', '70° · high latitude', '70° · alta latitud', '70° · hohe Breiten', '70° · haute latitude', '70° · alta latitude', '70° · 高纬度', '70°・高緯度'],
  'shell.53': ['53° · основная', '53° · main', '53° · principal', '53° · Hauptschale', '53° · principale', '53° · principal', '53° · 主壳层', '53°・メイン'],
  'shell.43': ['43° · средние широты', '43° · mid latitude', '43° · latitud media', '43° · mittlere Breiten', '43° · latitudes moyennes', '43° · latitude média', '43° · 中纬度', '43°・中緯度'],
  'shell.other': ['Прочие', 'Other', 'Otras', 'Sonstige', 'Autres', 'Outras', '其他', 'その他'],
  'stats.source': ['Источник', 'Source', 'Fuente', 'Quelle', 'Source', 'Fonte', '来源', '出典'],
  'stats.epoch': ['эпоха самых свежих элементов', 'newest element epoch', 'época más reciente', 'neueste Epoche', 'époque la plus récente', 'época mais recente', '最新历元', '最新元期'],

  'live.eyebrow': ['04 · Прямой эфир', '04 · Live feed', '04 · En directo', '04 · Live', '04 · En direct', '04 · Ao vivo', '04 · 实时', '04 · ライブ'],
  'live.title': ['Всё, что происходит сейчас', 'Everything happening now', 'Todo lo que pasa ahora', 'Alles, was gerade passiert', 'Tout ce qui se passe maintenant', 'Tudo o que acontece agora', '此刻正在发生的一切', '今起きていること'],
  'live.lead': [
    'Данные тянутся напрямую из открытых источников: орбиты, расписание запусков, космическая погода и свежая съёмка Земли. У каждого — статус и ссылка.',
    'Pulled straight from open sources: orbits, launch schedule, space weather and fresh Earth imagery. Each one shows its status and a link.',
    'Directo de fuentes abiertas: órbitas, calendario de lanzamientos, clima espacial e imágenes recientes. Cada una con estado y enlace.',
    'Direkt aus offenen Quellen: Bahnen, Startplan, Weltraumwetter und aktuelle Erdbilder. Jede mit Status und Link.',
    'Tiré directement de sources ouvertes : orbites, lancements, météo spatiale et images récentes. Chacune avec statut et lien.',
    'Direto de fontes abertas: órbitas, lançamentos, clima espacial e imagens recentes. Cada uma com status e link.',
    '直接来自公开数据源：轨道、发射计划、空间天气和最新地球影像。每个都显示状态和链接。',
    'オープンソースから直接取得：軌道、打ち上げ予定、宇宙天気、最新の地球画像。それぞれの状態とリンク付き。',
  ],
  'live.next': ['Следующий запуск Starlink', 'Next Starlink launch', 'Próximo lanzamiento Starlink', 'Nächster Starlink-Start', 'Prochain lancement Starlink', 'Próximo lançamento Starlink', '下一次星链发射', '次のStarlink打ち上げ'],
  'live.prev': ['Последний запуск', 'Latest launch', 'Último lanzamiento', 'Letzter Start', 'Dernier lancement', 'Último lançamento', '最近一次发射', '直近の打ち上げ'],
  'live.d': ['д', 'd', 'd', 'T', 'j', 'd', '天', '日'],
  'live.h': ['ч', 'h', 'h', 'h', 'h', 'h', '时', '時'],
  'live.m': ['м', 'm', 'm', 'm', 'm', 'm', '分', '分'],
  'live.s': ['с', 's', 's', 's', 's', 's', '秒', '秒'],
  'live.kp': ['Космическая погода', 'Space weather', 'Clima espacial', 'Weltraumwetter', 'Météo spatiale', 'Clima espacial', '空间天气', '宇宙天気'],
  'live.kpNote': [
    'Индекс Kp (0–9) — сила геомагнитной бури. Бури нагревают атмосферу и тормозят спутники: в феврале 2022 из-за этого сгорели 38 только что запущенных Starlink.',
    'The Kp index (0–9) measures geomagnetic storms. Storms heat the atmosphere and drag satellites down: in February 2022 one destroyed 38 freshly launched Starlinks.',
    'El índice Kp (0–9) mide tormentas geomagnéticas. Calientan la atmósfera y frenan satélites: en febrero de 2022 una destruyó 38 Starlink recién lanzados.',
    'Der Kp-Index (0–9) misst geomagnetische Stürme. Sie heizen die Atmosphäre auf und bremsen Satelliten: im Februar 2022 verglühten so 38 neue Starlinks.',
    'L’indice Kp (0–9) mesure les tempêtes géomagnétiques. Elles freinent les satellites : en février 2022, 38 Starlink tout juste lancés ont été perdus.',
    'O índice Kp (0–9) mede tempestades geomagnéticas. Elas freiam satélites: em fevereiro de 2022, 38 Starlink recém-lançados foram perdidos.',
    'Kp 指数（0–9）衡量地磁暴强度。地磁暴会加热大气、拖慢卫星：2022 年 2 月曾导致 38 颗刚发射的星链坠毁。',
    'Kp指数（0〜9）は磁気嵐の強さ。嵐は大気を加熱し衛星を減速させ、2022年2月には打ち上げ直後のStarlink38機が失われました。',
  ],
  'kp.quiet': ['Спокойно', 'Quiet', 'Calma', 'Ruhig', 'Calme', 'Calmo', '平静', '静穏'],
  'kp.active': ['Активно', 'Active', 'Activo', 'Aktiv', 'Actif', 'Ativo', '活跃', '活発'],
  'kp.storm': ['Буря', 'Storm', 'Tormenta', 'Sturm', 'Tempête', 'Tempestade', '风暴', '磁気嵐'],
  'live.imagery': ['Снимок Земли', 'Earth imagery', 'Imagen de la Tierra', 'Erdbild', 'Image de la Terre', 'Imagem da Terra', '地球影像', '地球画像'],
  'live.imageryNote': [
    'Слой «NASA вчера» — настоящая съёмка спутника NOAA-20 (прибор VIIRS) за {d}. Слой «Детальная» — мозаика высокого разрешения до уровня улиц.',
    'The “NASA yesterday” layer is real NOAA-20 VIIRS imagery from {d}. The “Detailed” layer is a high-resolution mosaic down to street level.',
    'La capa «NASA ayer» es imagen real del satélite NOAA-20 (VIIRS) del {d}. «Detallado» es un mosaico de alta resolución.',
    'Die Ebene „NASA gestern“ ist echtes NOAA-20-VIIRS-Bild vom {d}. „Detail“ ist ein hochaufgelöstes Mosaik bis auf Straßenebene.',
    'La couche « NASA hier » est une vraie image NOAA-20 VIIRS du {d}. « Détaillée » est une mosaïque haute résolution.',
    'A camada «NASA ontem» é imagem real do NOAA-20 (VIIRS) de {d}. «Detalhado» é um mosaico de alta resolução.',
    '“NASA 昨日”图层是 NOAA-20 卫星 VIIRS 于 {d} 拍摄的真实影像；“高清”图层为街道级高分辨率拼接图。',
    '「NASA 昨日」は{d}のNOAA-20（VIIRS）の実画像、「詳細」は街並みまで見える高解像度モザイクです。',
  ],
  'live.showToday': ['Показать на глобусе', 'Show on globe', 'Ver en el globo', 'Auf dem Globus zeigen', 'Afficher sur le globe', 'Mostrar no globo', '在地球上显示', '地球儀に表示'],
  'live.sources': ['Источники данных', 'Data sources', 'Fuentes de datos', 'Datenquellen', 'Sources de données', 'Fontes de dados', '数据来源', 'データソース'],
  'src.ok': ['работает', 'online', 'en línea', 'online', 'en ligne', 'online', '正常', '稼働中'],
  'src.err': ['недоступен', 'unavailable', 'no disponible', 'nicht erreichbar', 'indisponible', 'indisponível', '不可用', '利用不可'],
  'src.wait': ['проверяем…', 'checking…', 'comprobando…', 'prüfe…', 'vérification…', 'verificando…', '检查中…', '確認中…'],
  'src.fallback': ['резерв: встроенный снимок', 'fallback: bundled snapshot', 'respaldo: copia incluida', 'Fallback: Snapshot', 'secours : instantané intégré', 'reserva: cópia embutida', '备用：内置快照', '予備：内蔵スナップショット'],
  'src.tle': ['Орбиты (TLE)', 'Orbits (TLE)', 'Órbitas (TLE)', 'Bahnen (TLE)', 'Orbites (TLE)', 'Órbitas (TLE)', '轨道（TLE）', '軌道（TLE）'],
  'src.launch': ['Расписание запусков', 'Launch schedule', 'Calendario de lanzamientos', 'Startplan', 'Calendrier des lancements', 'Calendário de lançamentos', '发射计划', '打ち上げ予定'],
  'src.kp': ['Геомагнитный индекс Kp', 'Geomagnetic Kp index', 'Índice geomagnético Kp', 'Geomagnetischer Kp-Index', 'Indice géomagnétique Kp', 'Índice geomagnético Kp', '地磁 Kp 指数', '地磁気Kp指数'],
  'src.gibs': ['Суточная съёмка Земли', 'Daily Earth imagery', 'Imagen diaria de la Tierra', 'Tägliche Erdbilder', 'Imagerie quotidienne', 'Imagem diária da Terra', '每日地球影像', '毎日の地球画像'],
  'src.esri': ['Детальная мозаика', 'Detailed mosaic', 'Mosaico detallado', 'Detailmosaik', 'Mosaïque détaillée', 'Mosaico detalhado', '高清拼接影像', '詳細モザイク'],

  'how.eyebrow': ['05 · Под капотом', '05 · Under the hood', '05 · Por dentro', '05 · Unter der Haube', '05 · Sous le capot', '05 · Por dentro', '05 · 技术揭秘', '05 · 舞台裏'],
  'how.title': ['Настоящая орбитальная механика. В браузере.', 'Real orbital mechanics. In your browser.', 'Mecánica orbital real. En tu navegador.', 'Echte Bahnmechanik. Im Browser.', 'Vraie mécanique orbitale. Dans le navigateur.', 'Mecânica orbital real. No navegador.', '真正的轨道力学，就在浏览器里。', '本物の軌道力学を、ブラウザで。'],
  'how.1t': ['Орбитальные элементы', 'Orbital elements', 'Elementos orbitales', 'Bahnelemente', 'Éléments orbitaux', 'Elementos orbitais', '轨道根数', '軌道要素'],
  'how.1d': [
    'Каждые два часа CelesTrak публикует TLE — набор орбитальных элементов для каждого спутника. Мы берём данные, рассчитанные по эфемеридам оператора, а если сеть недоступна — встроенный снимок.',
    'Every two hours CelesTrak publishes TLEs — orbital elements for each satellite. We use the set fitted to the operator’s own ephemerides, with a bundled snapshot as fallback.',
    'Cada dos horas CelesTrak publica TLE — elementos orbitales de cada satélite. Usamos los ajustados a las efemérides del operador, con una copia incluida de respaldo.',
    'Alle zwei Stunden veröffentlicht CelesTrak TLEs — Bahnelemente jedes Satelliten. Wir nutzen die an Betreiber-Ephemeriden angepassten, mit Snapshot als Fallback.',
    'Toutes les deux heures, CelesTrak publie des TLE. Nous utilisons ceux ajustés aux éphémérides de l’opérateur, avec un instantané en secours.',
    'A cada duas horas a CelesTrak publica TLEs. Usamos os ajustados às efemérides do operador, com uma cópia embutida de reserva.',
    'CelesTrak 每两小时发布一次 TLE 轨道根数。我们使用依据运营商星历拟合的数据，网络不可用时使用内置快照。',
    'CelesTrakは2時間ごとにTLEを公開。運用者のエフェメリスに基づくデータを使い、オフライン時は内蔵スナップショットを使います。',
  ],
  'how.2t': ['SGP4 в фоновом потоке', 'SGP4 in a background thread', 'SGP4 en segundo plano', 'SGP4 im Hintergrund-Thread', 'SGP4 en arrière-plan', 'SGP4 em segundo plano', '后台线程运行 SGP4', 'バックグラウンドでSGP4'],
  'how.2d': [
    'Web Worker прогоняет модель SGP4 для ~10 000 аппаратов десятки раз в секунду: учитывает сжатие Земли, сопротивление атмосферы и возмущения. Интерфейс при этом не тормозит.',
    'A Web Worker runs SGP4 for ~10,000 spacecraft dozens of times a second, accounting for Earth’s oblateness, drag and perturbations — without blocking the UI.',
    'Un Web Worker ejecuta SGP4 para ~10 000 naves decenas de veces por segundo, con achatamiento terrestre, arrastre y perturbaciones, sin bloquear la interfaz.',
    'Ein Web Worker rechnet SGP4 für ~10.000 Objekte dutzendfach pro Sekunde — mit Erdabplattung, Luftwiderstand und Störungen, ohne die Oberfläche zu blockieren.',
    'Un Web Worker exécute SGP4 pour ~10 000 satellites des dizaines de fois par seconde, aplatissement, traînée et perturbations compris, sans bloquer l’interface.',
    'Um Web Worker roda SGP4 para ~10.000 naves dezenas de vezes por segundo, com achatamento, arrasto e perturbações, sem travar a interface.',
    'Web Worker 每秒数十次为约 10000 颗卫星运行 SGP4，考虑地球扁率、大气阻力和摄动，界面不卡顿。',
    'Web Workerが約1万機のSGP4を毎秒数十回計算。地球の扁平、大気抵抗、摂動を考慮しつつUIは止まりません。',
  ],
  'how.3t': ['Физика света и карта', 'Light physics & imagery', 'Física de la luz y mapas', 'Lichtphysik & Karten', 'Physique de la lumière', 'Física da luz e mapas', '光照物理与影像', '光の物理と地図'],
  'how.3d': [
    'Видеокарта решает, попал ли спутник в тень Земли, рисует огни городов, блик Солнца на океане и сумерки. При приближении подгружаются тайлы съёмки — до отдельных улиц.',
    'The GPU decides whether each satellite is in Earth’s shadow and draws city lights, sun glint and twilight. Zoom in and imagery tiles stream in — down to individual streets.',
    'La GPU decide si cada satélite está en sombra y dibuja luces urbanas, reflejo solar y crepúsculo. Al acercarte cargan teselas hasta nivel de calle.',
    'Die GPU entscheidet, ob ein Satellit im Erdschatten ist, und zeichnet Stadtlichter, Sonnenglanz und Dämmerung. Beim Zoomen laden Kacheln bis auf Straßenebene.',
    'Le GPU décide si chaque satellite est dans l’ombre et dessine lumières des villes, reflet du Soleil et crépuscule. En zoomant, les tuiles se chargent jusqu’aux rues.',
    'A GPU decide se cada satélite está na sombra e desenha luzes das cidades, reflexo do Sol e crepúsculo. Ao aproximar, os blocos carregam até as ruas.',
    'GPU 判断每颗卫星是否处于地球阴影中，并绘制城市灯光、太阳反光和晨昏线。放大时逐级加载影像瓦片，直至街道。',
    'GPUが各衛星の影判定、都市の灯り、太陽の反射、薄明を描画。ズームすると街路レベルまでタイルを読み込みます。',
  ],

  'banner.text': ['Разработка при поддержке', 'Developed with the support of', 'Desarrollado con el apoyo de', 'Entwickelt mit Unterstützung von', 'Développé avec le soutien de', 'Desenvolvido com o apoio de', '开发支持', '開発支援'],
  'footer.note': [
    'Независимый некоммерческий проект. Не связан со SpaceX и Starlink; названия принадлежат их владельцам.',
    'Independent non-commercial project. Not affiliated with SpaceX or Starlink; names belong to their owners.',
    'Proyecto independiente sin ánimo de lucro. Sin relación con SpaceX ni Starlink.',
    'Unabhängiges, nicht-kommerzielles Projekt. Nicht mit SpaceX oder Starlink verbunden.',
    'Projet indépendant non commercial. Sans lien avec SpaceX ni Starlink.',
    'Projeto independente sem fins comerciais. Sem vínculo com SpaceX ou Starlink.',
    '独立的非商业项目，与 SpaceX 及星链无关，名称归其所有者。',
    '独立した非営利プロジェクト。SpaceXおよびStarlinkとは無関係です。',
  ],
};

const IDX = Object.fromEntries(LANGS.map((l, i) => [l.code, i]));

export function detectLang() {
  try {
    const saved = localStorage.getItem('lang');
    if (saved && saved in IDX) return saved;
  } catch (e) {
    /* без хранилища — по браузеру */
  }
  const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
  for (const l of list) {
    const code = String(l).toLowerCase().split('-')[0];
    if (code in IDX) return code;
    // языки, близкие к русскому, — по-русски
    if (['uk', 'be', 'kk', 'ky', 'uz', 'tg', 'hy', 'az', 'ka'].includes(code)) return 'ru';
  }
  return 'en';
}

const I18nCtx = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(detectLang);
  const setLang = useCallback((l) => {
    setLangState(l);
    try {
      localStorage.setItem('lang', l);
    } catch (e) {
      /* ничего */
    }
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const value = useMemo(() => {
    const i = IDX[lang];
    const meta = LANGS[i];
    const t = (key, vars) => {
      const row = T[key];
      let s = row ? row[i] ?? row[1] : key;
      if (vars) for (const k in vars) s = s.split(`{${k}}`).join(vars[k]);
      return s;
    };
    const fmt = (n, d = 0) =>
      Number.isFinite(n)
        ? n.toLocaleString(meta.locale, { maximumFractionDigits: d, minimumFractionDigits: d })
        : '—';
    return { lang, setLang, t, fmt, locale: meta.locale };
  }, [lang, setLang]);
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export const useI18n = () => useContext(I18nCtx);
