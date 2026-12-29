// ชุดตัวละคร: ชื่อชุด
// หนังทุกเรื่องที่ใช้ชุดนี้วาดตัวละครจากไฟล์นี้ แก้ที่นี่ที่เดียวหน้าตาเปลี่ยนทุกเรื่อง
export default ({ actor, put, rect, oval, dot, path, line, shadow, wave, times, dark, light }) => {
  const HERO = { skin: '#f0b78e', hair: 'messy', hairColor: '#3b2a3f', top: 'hoodie', topColor: '#e2574c', bottomColor: '#3d4a7a' };

  return {
    about: 'ชุดนี้คือใคร อยู่ในโลกแบบไหน',
    people: {
      // ชื่อย่อภาษาอังกฤษ: ใช้ใน script ของหนัง
      hero: { name: 'ชื่อ', role: 'ตัวเอก', about: 'อายุ นิสัย สิ่งที่อยากได้ จุดอ่อน คำพูดติดปาก', voice: '', color: '#ffe066', draw: pose => actor(HERO, pose) },
    },
  };
};
