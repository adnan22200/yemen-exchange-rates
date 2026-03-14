// routes/public.js
const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', async (req, res) => {
  try {
    const rates = await db.getRates();
    const logoPath = await db.getSetting('logo_path');
    const social = {
      facebook: await db.getSetting('social_facebook'),
      whatsapp: await db.getSetting('social_whatsapp'),
      instagram: await db.getSetting('social_instagram'),
      x: await db.getSetting('social_x'),
      telegram: await db.getSetting('social_telegram')
    };
    const socialIcons = {
      facebook: await db.getSetting('social_facebook_icon'),
      whatsapp: await db.getSetting('social_whatsapp_icon'),
      instagram: await db.getSetting('social_instagram_icon'),
      x: await db.getSetting('social_x_icon'),
      telegram: await db.getSetting('social_telegram_icon')
    };

    // تسجيل الزيارة (تجاهل البوتات)
    try {
      const ua = req.get('user-agent') || '';
      const isBot = /bot|crawler|spider|crawling/i.test(ua);
      if (!isBot) {
        const ipHeader = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
        const ip = ipHeader || req.ip;
        await db.logVisit({ ip, user_agent: ua, path: req.originalUrl || '/' });
      }
    } catch (e) {
      console.warn('تعذر تسجيل الزيارة:', e.message);
    }

    res.render('public/index', { rates, logoPath, social, socialIcons });
  } catch (err) {
    console.error(err);
    res.status(500).send('حدث خطأ غير متوقع.');
  }
});

module.exports = router;