// ฟ้ากับกบ: ชุดตัวละครตัวอย่าง มีทั้งคนที่ใช้ actor และสัตว์ที่วาดเอง
export default ({ actor, put, oval, dot, path, line, shadow, wave }) => {
  const FAH = { skin: '#f3bd95', hair: 'bob', hairColor: '#33253f', top: 'school', topColor: '#fff3df', accent: '#e2574c', bottom: 'skirt', bottomColor: '#35457c', shoes: '#4a2f3c', size: .9, seed: 2, blush: 1 };

  // ตัวละครที่ไม่ใช่คน วาดเองเป็นฟังก์ชัน จุด 0,0 อยู่ที่พื้นเหมือน actor
  const frog = ({ x, y, s = 1, t = 0, talk = 0, hop = 0, arm = 0, mood = 'calm' }) => { const happy = mood === 'happy' || mood === 'laugh', tilt = { sad: 14, cry: 14, scared: 14, angry: -16 }[mood]; return put(x, y, shadow(0, 4, 120) + put(0, -hop, 
    oval(-92, -26, 58, 26, '#3f9a5b', {}) + oval(92, -26, 58, 26, '#378c52') + oval(0, -92, 118, 96 + wave(t, .4, 3), '#58b96c') + oval(0, -72, 80, 66, '#d9f2b4')
    + line([[96, -100], [150, -150 - arm * 60], [172, -190 - arm * 190]], '#4bab60', 30) + line([[-96, -100], [-140, -60], [-120, -24]], '#4bab60', 30)
    + put(0, -196, oval(0, 0, 128, 84, '#62c676') + [-1, 1].map(d => dot(d * 66, -66, 46, '#62c676') + (happy ? line([[d * 66 - 22, -60], [d * 66, -84], [d * 66 + 22, -60]], '#21382a', 10) : dot(d * 66, -68, 33, '#fffdf0') + dot(d * 66 - 6, -66, 16, '#21382a') + dot(d * 66, -74, 5, '#fff')) + oval(d * 92, 12, 22, 13, '#ff9a8a', { opacity: .5 })).join('')
      + (talk > .08 ? oval(0, 26, 40, 8 + talk * 30, '#6d1f38') : path(tilt ? 'M-44,40Q0,8 44,40' : 'M-52,18Q0,54 52,18', 'none', { stroke: '#21382a', strokeWidth: 9, strokeLinecap: 'round' })) + (tilt ? [-1, 1].map(d => line([[d * 44, -120 - tilt], [d * 94, -120 + tilt]], '#2f7d49', 11)).join('') : ''), { rot: wave(t, .3, 2) })), { s }); };

  return {
    about: 'เด็กหญิงขี้ลืมกับกบใจดี ในเมืองเล็กที่ฝนตกบ่อย',
    people: {
      fah: { name: 'ฟ้า', role: 'ตัวเอก', about: 'อายุสิบสอง ขี้ลืม บ่นเก่งแต่ใจอ่อน อยากมีเพื่อน', voice: '', color: '#ffa8c5', draw: pose => actor(FAH, pose) },
      frog: { name: 'กบ', role: 'เพื่อน', about: 'พูดน้อย ใจกว้าง คิดว่าทุกปัญหาแก้ได้ด้วยใบบัว', voice: '', color: '#b9f6a5', draw: frog },
    },
  };
};
