export const CHARACTER_ROSTER = [
  {
    id: 'cat_meme',
    species: 'cat',
    emoji: '🐱',
    memeTag: 'MÈO QUẠO / BÉO Ú',
    name: 'Miu Quạu',
    roleTitle: 'Mèo Meme Béo Ú Nhanh Nhẹn',
    color: 0xff9f43,
    earColor: 0xffbe76,
    accentColor: 0xff6b6b,
    hex: '#ff9f43',
    controls: {
      move: 'W A S D',
      action: 'SPACE',
      keys: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', action: 'Space' }
    }
  },
  {
    id: 'dog_meme',
    species: 'dog',
    emoji: '🐶',
    memeTag: 'CHÓ CHEEMS / SHIBA CUTE',
    name: 'Corgi Bonk',
    roleTitle: 'Chó Meme Mông To Dẻo Dai',
    color: 0xf7b731,
    earColor: 0xffeaa7,
    accentColor: 0xfa8231,
    hex: '#f7b731',
    controls: {
      move: 'Mũi Tên',
      action: 'SHIFT',
      keys: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', action: 'ShiftRight' }
    }
  },
  {
    id: 'panda_meme',
    species: 'panda',
    emoji: '🐼',
    memeTag: 'GẤU TRÚC LĂN LỘN',
    name: 'Trúc Bơ',
    roleTitle: 'Gấu Trúc Meme Tròn Vo',
    color: 0xf8f9fa,
    earColor: 0x2d3436,
    accentColor: 0xff758f,
    hex: '#e2e8f0',
    controls: {
      move: 'I J K L',
      action: 'U',
      keys: { up: 'KeyI', down: 'KeyK', left: 'KeyJ', right: 'KeyL', action: 'KeyU' }
    }
  },
  {
    id: 'cow_meme',
    species: 'cow',
    emoji: '🐮',
    memeTag: 'BÒ SỮA NGÁO NGƠ',
    name: 'Bò Mộng Mơ',
    roleTitle: 'Bò Meme Đốm Sữa Cơ Bắp',
    color: 0xffffff,
    earColor: 0xffb3c6,
    accentColor: 0x343a40,
    hex: '#f8fafc',
    controls: {
      move: 'T F G H',
      action: 'R',
      keys: { up: 'KeyT', down: 'KeyG', left: 'KeyF', right: 'KeyH', action: 'KeyR' }
    }
  },
  {
    id: 'duck_meme',
    species: 'duck',
    emoji: '🦆',
    memeTag: 'VỊT VÀNG QUẠC QUẠC',
    name: 'Vịt Khờ Khạo',
    roleTitle: 'Vịt Meme Mỏ Vàng Đột Phá',
    color: 0xffe066,
    earColor: 0xff922b,
    accentColor: 0x38d9a9,
    hex: '#ffd43b',
    controls: {
      move: 'Numpad 8/4/5/6',
      action: 'Numpad 0',
      keys: { up: 'Numpad8', down: 'Numpad5', left: 'Numpad4', right: 'Numpad6', action: 'Numpad0' }
    }
  }
];

export const LEVELS = [
  {
    id: 1,
    name: "Bàn Trà Chiều & Góc Meme",
    ropeType: "elastic",
    ropeLabel: "Dây Đàn Hồi",
    ropeIcon: "🪢",
    themeBg: 0x241938,
    fogColor: 0x241938,
    ambientTint: 0xfff0db,
    spawnCenter: [-7.8, 2.5, 0],
    exit: [11.2, 2.4, 0],
    platforms: [
      { pos: [-8.2, 0.5, 0], size: [5.4, 1.0, 5.4], color: 0x9c6644, label: "book" },
      { pos: [-2.8, 0.8, -1.4], size: [2.6, 0.5, 2.6], color: 0xe09f3e, label: "coaster" },
      { pos: [3.4, 1.6, 0], size: [4.6, 1.2, 4.6], color: 0xf4a261, label: "cake" },
      { pos: [11.0, 1.5, 0], size: [4.4, 1.0, 4.8], color: 0x2a9d8f, label: "saucer" }
    ],
    obstacles: [
      { type: "spike_cushion", pos: [-0.8, 0.55, -1.2], size: [1.5, 0.65, 1.5], color: 0xff5e7e, patrolAxis: "z", patrolRange: 1.8, patrolSpeed: 1.7 },
      { type: "rolling_pin", pos: [6.8, 1.6, 0.8], size: [1.3, 1.3, 1.3], color: 0xffd166, patrolAxis: "x", patrolRange: 1.4, patrolSpeed: 2.0 }
    ],
    seesaws: [
      {
        pos: [-5.4, 1.15, 0.6],
        length: 4.8,
        width: 1.25,
        thickness: 0.24,
        color: 0xffd166,
        maxTilt: 0.34,
        stiffness: 6.5
      }
    ],
    bouncers: [
      { pos: [0.3, 0.9, 1.5], radius: 0.95, power: 13.8, color: 0xff758f }
    ],
    treasures: [
      { id: "t1", name: "Nhẫn Đường Phèn", pos: [-5.4, 2.1, 0.6], weight: 0.85, color: 0xffd166 },
      { id: "t2", name: "Thìa Vàng Hoàng Gia", pos: [3.4, 2.9, -1.2], weight: 1.05, color: 0xffb703 },
      { id: "t3", name: "Viên Ngọc Trà Bá Tước", pos: [3.8, 2.9, 1.2], weight: 1.05, color: 0x00f5d4 }
    ],
    props: [
      { type: "book_stack", pos: [-8.2, 1.0, 0], args: [5.2, 0.9, 5.2] },
      { type: "ruler_marks", pos: [-5.4, 1.15, 0.6], args: [4.8, 1.25] },
      { type: "spoon", pos: [-2.8, 1.05, -1.4] },
      { type: "teacup", pos: [-9.2, 1.0, -1.8] },
      { type: "candle", pos: [10.2, 2.0, -1.6] },
      { type: "garden_diorama", pos: [0, -5.5, 0] }
    ]
  },
  {
    id: 2,
    name: "Xưởng Giả Kim Kẹo Ngọt",
    ropeType: "rubber_bounce",
    ropeLabel: "Dây Cao Su Bật Nảy",
    ropeIcon: "🪀",
    themeBg: 0x15263b,
    fogColor: 0x15263b,
    ambientTint: 0xd8f3dc,
    spawnCenter: [-9.6, 2.5, 0],
    exit: [11.8, 3.6, 0],
    platforms: [
      { pos: [-9.6, 0.5, 0], size: [4.8, 1.0, 5.0], color: 0x4a5759, label: "slate" },
      { pos: [-4.2, 1.2, -1.6], size: [3.2, 0.8, 3.2], color: 0x6d597a, label: "crystal" },
      { pos: [-3.6, 1.2, 1.8], size: [3.2, 0.8, 3.2], color: 0x6d597a, label: "crystal" },
      { pos: [2.8, 2.5, 0], size: [4.8, 1.0, 4.8], color: 0xb56576, label: "shelf" },
      { pos: [11.5, 3.0, 0], size: [4.4, 0.9, 4.6], color: 0x38b000, label: "scroll" }
    ],
    obstacles: [
      { type: "hazard_block", pos: [-1.4, 1.5, 0.5], size: [1.4, 1.0, 1.4], color: 0xff4d6d, patrolAxis: "z", patrolRange: 2.4, patrolSpeed: 2.2 },
      { type: "rolling_pin", pos: [4.6, 3.2, -1.2], size: [1.3, 1.3, 1.3], color: 0x4cc9f0, patrolAxis: "z", patrolRange: 1.8, patrolSpeed: 1.9 }
    ],
    seesaws: [
      {
        pos: [-6.8, 1.2, 0],
        length: 4.4,
        width: 1.2,
        thickness: 0.24,
        color: 0x4cc9f0,
        maxTilt: 0.36,
        stiffness: 6.0
      }
    ],
    movingPlatforms: [
      {
        pos: [7.2, 2.7, 0],
        size: [2.7, 0.5, 3.1],
        color: 0x4cc9f0,
        axis: "z",
        range: 2.2,
        speed: 1.8
      }
    ],
    bouncers: [
      { pos: [-0.8, 1.3, 0], radius: 0.95, power: 15.2, color: 0x9b5de5 }
    ],
    treasures: [
      { id: "a1", name: "Lọ Thuốc Tàng Hình", pos: [-4.2, 2.3, -1.6], weight: 0.95, color: 0x00bbf9 },
      { id: "a2", name: "Đá Triết Gia", pos: [2.8, 3.7, 0], weight: 1.2, color: 0xf15bb5 },
      { id: "a3", name: "Chìa Khóa Mặt Trăng", pos: [7.2, 3.6, 0], weight: 1.0, color: 0xfee440 }
    ],
    props: [
      { type: "book_stack", pos: [-9.6, 1.0, 0], args: [4.6, 0.9, 4.8] },
      { type: "spoon", pos: [-3.6, 1.6, 1.8] },
      { type: "potion", pos: [-10.4, 1.0, 1.6] },
      { type: "candle", pos: [3.8, 3.0, -1.7] },
      { type: "garden_diorama", pos: [0, -5.5, 0] }
    ]
  },
  {
    id: 3,
    name: "Bảo Tàng Tí Hon Rực Rỡ",
    ropeType: "electric_stealth",
    ropeLabel: "Dây Điện & Tàng Hình",
    ropeIcon: "⚡",
    themeBg: 0x26122e,
    fogColor: 0x26122e,
    ambientTint: 0xffe5ec,
    spawnCenter: [-10.5, 2.5, 0],
    exit: [12.5, 4.2, 0],
    requiresPowerSwitch: true,
    powerSwitchPos: [1.0, 3.1, 0],
    platforms: [
      { pos: [-10.5, 0.5, 0], size: [4.6, 1.0, 4.8], color: 0x3d405b, label: "marble" },
      { pos: [-5.2, 1.4, 0], size: [3.2, 0.7, 3.6], color: 0xe07a5f, label: "pedestal1" },
      { pos: [0.8, 2.3, -1.8], size: [3.0, 0.7, 3.0], color: 0xf2cc8f, label: "pedestal2" },
      { pos: [1.2, 2.3, 1.8], size: [3.0, 0.7, 3.0], color: 0xf2cc8f, label: "pedestal3" },
      { pos: [6.8, 3.2, 0], size: [4.2, 0.9, 4.4], color: 0x81b29a, label: "bridge" },
      { pos: [12.2, 3.6, 0], size: [4.2, 1.0, 4.4], color: 0xffb703, label: "vault" }
    ],
    obstacles: [
      { type: "spike_cushion", pos: [-3.4, 1.9, 0.8], size: [1.4, 0.75, 1.4], color: 0xff5e7e, patrolAxis: "z", patrolRange: 1.6, patrolSpeed: 2.3 },
      { type: "hazard_block", pos: [8.6, 4.1, 0], size: [1.5, 1.1, 1.5], color: 0xff006e, patrolAxis: "z", patrolRange: 1.9, patrolSpeed: 2.1 }
    ],
    seesaws: [
      {
        pos: [-7.8, 1.3, 0],
        length: 4.2,
        width: 1.2,
        thickness: 0.24,
        color: 0xffd166,
        maxTilt: 0.35,
        stiffness: 6.2
      }
    ],
    movingPlatforms: [
      {
        pos: [-2.1, 1.8, 0],
        size: [2.2, 0.45, 2.4],
        color: 0xff758f,
        axis: "y",
        range: 1.1,
        speed: 2.1
      }
    ],
    bouncers: [
      { pos: [4.0, 2.4, 0], radius: 0.95, power: 15.8, color: 0x06d6a0 }
    ],
    treasures: [
      { id: "m1", name: "Vương Miện Mèo Béo", pos: [-5.2, 2.5, 0], weight: 1.15, color: 0xffd166 },
      { id: "m2", name: "Trứng Rồng Pha Lê", pos: [0.8, 3.4, -1.8], weight: 1.15, color: 0xff006e },
      { id: "m3", name: "Kim Cương Trái Tim", pos: [6.8, 4.4, 0], weight: 1.3, color: 0x3a86ff }
    ],
    props: [
      { type: "book_stack", pos: [-10.5, 1.0, 0], args: [4.4, 0.9, 4.6] },
      { type: "outlet_socket", pos: [1.0, 2.7, 0] },
      { type: "teacup", pos: [-11.2, 1.0, -1.6] },
      { type: "potion", pos: [12.8, 4.1, 1.5] },
      { type: "garden_diorama", pos: [0, -5.5, 0] }
    ]
  },
  {
    id: 4,
    name: "Vườn Bánh & Cầu Vồng Meme",
    ropeType: "elastic",
    ropeLabel: "Dây Cầu Vồng Đàn Hồi",
    ropeIcon: "🌈",
    themeBg: 0x1d2b3a,
    fogColor: 0x1d2b3a,
    ambientTint: 0xfff3b0,
    spawnCenter: [-11.2, 2.5, 0],
    exit: [13.2, 4.4, 0],
    platforms: [
      { pos: [-11.2, 0.5, 0], size: [4.8, 1.0, 5.2], color: 0xff9f1c, label: "cookie" },
      { pos: [-5.6, 1.3, -1.6], size: [3.4, 0.8, 3.4], color: 0x2ec4b6, label: "mint" },
      { pos: [-5.0, 1.3, 1.8], size: [3.4, 0.8, 3.4], color: 0xffbf69, label: "caramel" },
      { pos: [1.4, 2.4, 0], size: [4.8, 1.0, 5.0], color: 0xef476f, label: "berry" },
      { pos: [7.6, 3.2, -1.2], size: [3.2, 0.8, 3.2], color: 0x118ab2, label: "soda" },
      { pos: [13.0, 3.7, 0], size: [4.6, 1.0, 4.8], color: 0x06d6a0, label: "finish" }
    ],
    obstacles: [
      { type: "rolling_pin", pos: [-2.2, 2.1, 0], size: [1.4, 1.4, 1.4], color: 0xffd166, patrolAxis: "z", patrolRange: 2.3, patrolSpeed: 2.4 },
      { type: "spike_cushion", pos: [1.4, 3.2, 1.2], size: [1.5, 0.8, 1.5], color: 0xff5e7e, patrolAxis: "x", patrolRange: 1.7, patrolSpeed: 2.0 },
      { type: "hazard_block", pos: [10.2, 4.1, 0.8], size: [1.5, 1.1, 1.5], color: 0xff006e, patrolAxis: "z", patrolRange: 1.8, patrolSpeed: 2.2 }
    ],
    seesaws: [
      {
        pos: [-8.4, 1.2, 0],
        length: 4.4,
        width: 1.25,
        thickness: 0.24,
        color: 0xffd166,
        maxTilt: 0.36,
        stiffness: 6.2
      }
    ],
    movingPlatforms: [
      {
        pos: [4.5, 2.8, 0],
        size: [2.6, 0.5, 3.0],
        color: 0x4cc9f0,
        axis: "y",
        range: 1.25,
        speed: 2.0
      }
    ],
    bouncers: [
      { pos: [7.6, 3.7, 1.2], radius: 0.95, power: 16.0, color: 0xff758f }
    ],
    treasures: [
      { id: "d1", name: "Bánh Quy Meme Hoàng Kim", pos: [-5.6, 2.4, -1.6], weight: 1.0, color: 0xffd166 },
      { id: "d2", name: "Trà Sữa Trân Châu Vũ Trụ", pos: [1.4, 3.6, -1.2], weight: 1.2, color: 0xff758f },
      { id: "d3", name: "Cúp Vàng Đạo Chích", pos: [7.6, 4.4, -1.2], weight: 1.25, color: 0x00f5d4 }
    ],
    props: [
      { type: "book_stack", pos: [-11.2, 1.0, 0], args: [4.6, 0.9, 5.0] },
      { type: "teacup", pos: [-12.0, 1.0, -1.8] },
      { type: "potion", pos: [13.6, 4.2, -1.5] },
      { type: "candle", pos: [12.4, 4.2, 1.5] },
      { type: "garden_diorama", pos: [0, -5.5, 0] }
    ]
  }
];
