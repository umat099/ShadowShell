import { SoftwareCatalogItem } from '../types/game';

export const SOFTWARE_CATALOG: SoftwareCatalogItem[] = [
  // ================= ЗАЩИТА (DEFENSE) =================
  {
    key: 'firewall',
    category: 'defense',
    name: 'Firewall',
    codeName: 'Aegis Perimeter',
    description:
      'Сетевой экран первой линии. Блокирует попытки сканирования и проникновения без достаточного уровня Bypasser.',
    baseCostBtc: 0.25,
    baseCostCredits: 220,
    maxLevel: 10,
    effectPerLevel: '+12 к защите периметра за уровень',
  },
  {
    key: 'encryptor',
    category: 'defense',
    name: 'Encryptor',
    codeName: 'VaultCipher AES-X',
    description:
      'Шифрует ваш биткоин-кошелёк и локальные ключи. Снижает шанс кражи BTC против вражеского Cracker.',
    baseCostBtc: 0.35,
    baseCostCredits: 280,
    maxLevel: 10,
    effectPerLevel: '+12 к шифрованию кошелька за уровень',
  },
  {
    key: 'antivirus',
    category: 'defense',
    name: 'Antivirus',
    codeName: 'Sentinel AV',
    description:
      'Обнаруживает и удаляет вражеские программы Miner и Spyware с вашего узла, предотвращая утечку BTC.',
    baseCostBtc: 0.2,
    baseCostCredits: 200,
    maxLevel: 10,
    effectPerLevel: 'Очистка вредоносных майнеров и шпионов',
  },
  {
    key: 'locker',
    category: 'defense',
    name: 'Locker (Locer)',
    codeName: 'Deadbolt Lock',
    description:
      'Экстренный блокировщик транзакций. Даже при прорыве защиты резко ограничивает объём похищаемых BTC.',
    baseCostBtc: 0.4,
    baseCostCredits: 320,
    maxLevel: 10,
    effectPerLevel: '-6% потерь BTC при взломе за уровень',
  },

  // ================= АТАКА (ATTACK) =================
  {
    key: 'bypasser',
    category: 'attack',
    name: 'Bypasser',
    codeName: 'GhostTunnel',
    description:
      'Эксплойт-прокси для обхода вражеского Firewall. Необходим для прорыва защищённых узлов игроков.',
    baseCostBtc: 0.25,
    baseCostCredits: 240,
    maxLevel: 10,
    effectPerLevel: '+12 к пробитию Firewall за уровень',
  },
  {
    key: 'cracker',
    category: 'attack',
    name: 'Cracker',
    codeName: 'HashRipper GPU',
    description:
      'Брутфорс-взломщик криптозащиты Encryptor. Позволяет извлекать BTC из зашифрованных кошельков цели.',
    baseCostBtc: 0.35,
    baseCostCredits: 300,
    maxLevel: 10,
    effectPerLevel: '+12 к взлому Encryptor за уровень',
  },
  {
    key: 'miner',
    category: 'attack',
    name: 'Miner',
    codeName: 'ShadowRig Daemon',
    description:
      'Увеличивает собственную добычу BTC и позволяет внедрять скрытый майнер на взломанный узел противника.',
    baseCostBtc: 0.3,
    baseCostCredits: 260,
    maxLevel: 10,
    effectPerLevel: '+0.08 BTC добычи и заражение целей',
  },
  {
    key: 'spyware',
    category: 'attack',
    name: 'Spyware',
    codeName: 'SilentEye',
    description:
      'Шпионский сканер разведки. Раскрывает точный баланс BTC, уровни защиты и группу других игроков.',
    baseCostBtc: 0.18,
    baseCostCredits: 180,
    maxLevel: 10,
    effectPerLevel: 'Глубокая разведка целей в PvP-сети',
  },
  {
    key: 'decompiler',
    category: 'attack',
    name: 'Decompiler',
    codeName: 'IDA-Break',
    description:
      'Декомпилятор защитных локеров. Пробивает вражеский Locker (Locer) и увеличивает долю кражи BTC.',
    baseCostBtc: 0.45,
    baseCostCredits: 360,
    maxLevel: 10,
    effectPerLevel: '+5% к краже BTC и пробитию Locker',
  },
];

export const GROUP_MISSIONS_POOL = [
  {
    title: 'Массированный штурм банковских шлюзов',
    goal: 5,
    rewardBtc: 2.5,
  },
  {
    title: 'Синхронная перегрузка дата-центра',
    goal: 8,
    rewardBtc: 4.0,
  },
  {
    title: 'Кооперативный перехват крипто-транзакций',
    goal: 12,
    rewardBtc: 6.5,
  },
];
