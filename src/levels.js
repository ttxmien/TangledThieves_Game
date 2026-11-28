export const CHARACTER_ROSTER = [
  {
    id: 'pip',
    name: 'Pip',
    roleTitle: 'Mèo Cam Nhanh Nhẹn',
    color: 0xff8c42,
    earColor: 0xffb703,
    hex: '#ff8c42',
    controls: {
      move: 'W A S D',
      action: 'SPACE',
      keys: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', action: 'Space' }
    }
  },
  {
    id: 'momo',
    name: 'Momo',
    roleTitle: 'Thỏ Xanh Dẻo Dai',
    color: 0x00e5ff,
    earColor: 0x72efdd,
    hex: '#00e5ff',
    controls: {
      move: 'Mũi Tên',
      action: 'SHIFT',
      keys: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', action: 'ShiftRight' }
    }
  },
  {
    id: 'kiki',
    name: 'Kiki',
    roleTitle: 'Cáo Hồng Láu Cá',
    color: 0xff5e7e,
    earColor: 0xffb3c6,
    hex: '#ff5e7e',
    controls: {
      move: 'I J K L',
      action: 'U',
      keys: { up: 'KeyI', down: 'KeyK', left: 'KeyJ', right: 'KeyL', action: 'KeyU' }
    }
  },
  {
    id: 'bobo',
    name: 'Bobo',
    roleTitle: 'Gấu Tím Cơ Bắp',
    color: 0xb565ff,
    earColor: 0xd8b4fe,
    hex: '#b565ff',
    controls: {
      move: 'T F G H',
      action: 'R',
      keys: { up: 'KeyT', down: 'KeyG', left: 'KeyF', right: 'KeyH', action: 'KeyR' }
    }
  },
  {
    id: 'zuzu',
    name: 'Zuzu',
    roleTitle: 'Sóc Vàng Đột Phá',
    color: 0x06d6a0,
    earColor: 0x9ef01a,
    hex: '#06d6a0',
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
    name: "Bàn Trà Chiều",
    ropeType: "elastic",
    ropeLabel: "Dây Đàn Hồi",
    ropeIcon: "🪢",
    themeBg: 0x2b1d3a,
    fogColor: 0x2b1d3a,
    ambientTint: 0xffecd2,
    spawnCenter: [-7.8, 2.5, 0],
    exit: [11.2, 2.4, 0],
    platforms: [
      // Starting giant hardcover book (50x scaled book)
      { pos: [-8.2, 0.5, 0], size: [5.4, 1.0, 5.4], color: 0x8d5b4c, label: "book" },
      // Stepping coaster
      { pos: [-2.8, 0.8, -1.4], size: [2.6, 0.5, 2.6], color: 0xe09f3e, label: "coaster" },
      // Cake stand
      { pos: [3.4, 1.6, 0], size: [4.6, 1.2, 4.6], color: 0xf4a261, label: "cake" },
      // Exit saucer platform
      { pos: [11.0, 1.5, 0], size: [4.4, 1.0, 4.8], color: 0x2a9d8f, label: "saucer" }
    ],
    seesaws: [
      // Hook seesaw ruler right from second 1 creating chain-reaction chaos!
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
      { type: "desk_environment", pos: [0, -5.5, 0] }
    ]
  },
  {
    id: 2,
    name: "Xưởng Giả Kim",
    ropeType: "rubber_bounce",
    ropeLabel: "Dây Cao Su Bật Nảy",
    ropeIcon: "🪀",
    themeBg: 0x192338,
    fogColor: 0x192338,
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
      { type: "desk_environment", pos: [0, -5.5, 0] }
    ]
  },
  {
    id: 3,
    name: "Bảo Tàng Tí Hon",
    ropeType: "electric_stealth",
    ropeLabel: "Dây Điện & Tàng Hình",
    ropeIcon: "⚡",
    themeBg: 0x24142c,
    fogColor: 0x24142c,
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
      { type: "desk_environment", pos: [0, -5.5, 0] }
    ]
  }
];
