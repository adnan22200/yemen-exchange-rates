// routes/admin.js
const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();
const db = require('../db');
const { ensureAuth } = require('../middleware/auth');
const path = require('path');
const multer = require('multer');

// إعداد multer لرفع الشعار إلى مجلد public/img
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'public', 'img')),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, 'logo_' + Date.now() + ext);
    }
  }),
  limits: { fileSize: 2 * 1024 * 1024 }, // حد 2MB
  fileFilter: (req, file, cb) => {
    const ok = ['.png', '.jpg', '.jpeg', '.webp'].includes(path.extname(file.originalname).toLowerCase());
    cb(ok ? null : new Error('صيغة الملف غير مدعومة. يُسمح بـ PNG/JPG/JPEG/WebP'), ok);
  }
});

// مُحمّل خاص بأيقونات الروابط الاجتماعية
const uploadSocialIcons = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'public', 'img')),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const cleanField = String(file.fieldname || '').replace(/^icon_/, '');
      cb(null, 'social_' + cleanField + '_' + Date.now() + ext);
    }
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = ['.png', '.jpg', '.jpeg', '.webp'].includes(path.extname(file.originalname).toLowerCase());
    cb(ok ? null : new Error('صيغة الملف غير مدعومة. يُسمح بـ PNG/JPG/JPEG/WebP'), ok);
  }
});

// صفحة تسجيل الدخول
router.get('/login', (req, res) => {
  res.render('admin/login', { error: null });
});

// إعادة توجيه المسار الأساسي للوحة التحكم
router.get('/', (req, res) => {
  const adminBase = (req.app && req.app.locals && req.app.locals.ADMIN_PATH) || '/admin';
  if (req.session && req.session.user) {
    return res.redirect(adminBase + '/dashboard');
  }
  return res.redirect(adminBase + '/login');
});

// معالجة تسجيل الدخول
router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  try {
    const admin = await db.getAdminByUsername(username);
    if (!admin) {
      return res.render('admin/login', { error: 'بيانات الدخول غير صحيحة.' });
    }
    const ok = bcrypt.compareSync(password, admin.password_hash);
    if (!ok) {
      return res.render('admin/login', { error: 'بيانات الدخول غير صحيحة.' });
    }
    req.session.user = { id: admin.id, username: admin.username };
    res.redirect('/admin/dashboard');
  } catch (err) {
    console.error(err);
    res.render('admin/login', { error: 'حدث خطأ أثناء تسجيل الدخول.' });
  }
});

// لوحة التحكم الرئيسية
// routes/admin.js
router.get('/dashboard', ensureAuth, async (req, res) => {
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
    const message = req.session.notice || null;
    req.session.notice = null;

    // تمرير إحصائيات الزوار بشكل آمن (إن لم تكن الدوال موجودة سترجع 0)
    const stats = {
      totalVisits: typeof db.getTotalVisits === 'function' ? await db.getTotalVisits() : 0,
      todayVisits: typeof db.getTodayVisits === 'function' ? await db.getTodayVisits() : 0,
      uniqueVisitors: typeof db.getUniqueVisitors === 'function' ? await db.getUniqueVisitors() : 0,
      todayUniqueVisitors: typeof db.getTodayUniqueVisitors === 'function' ? await db.getTodayUniqueVisitors() : 0
    };

    return res.render('admin/dashboard', { user: req.session.user, rates, logoPath, social, message, error: null, stats });
  } catch (err) {
    console.error(err);
    res.status(500).send('حدث خطأ غير متوقع.');
  }
});

// إضافة سعر صرف جديد
router.post('/rate', ensureAuth, async (req, res) => {
  const { currency_code, province, buy_price, sell_price } = req.body || {};
  // تحقق بسيط من الإدخالات
  if (!currency_code || !province || !buy_price || !sell_price) {
    const rates = await db.getRates();
    return res.render('admin/dashboard', {
      user: req.session.user,
      rates,
      message: null,
      error: 'يرجى تعبئة جميع الحقول المطلوبة.'
    });
  }
  try {
    await db.addRate({
      currency_code: String(currency_code).trim(),
      country_name: String(province).trim(),
      buy_price: Number(buy_price),
      sell_price: Number(sell_price)
    });

    // إعادة توجيه بعد النجاح لتفادي الصفحة البيضاء
    const adminBase = (req.app && req.app.locals && req.app.locals.ADMIN_PATH) || '/admin';
    return res.redirect(adminBase + '/dashboard');
  } catch (err) {
    console.error(err);
    const rates = await db.getRates();
    return res.render('admin/dashboard', {
      user: req.session.user,
      rates,
      message: null,
      error: 'حدث خطأ أثناء الإضافة.'
    });
  }
});

// رفع/تحديث الشعار
router.post('/logo', ensureAuth, upload.single('logo'), async (req, res) => {
  try {
    if (!req.file) {
      const rates = await db.getRates();
      const logoPath = await db.getSetting('logo_path');
      return res.render('admin/dashboard', {
        user: req.session.user,
        rates,
        logoPath,
        message: null,
        error: 'يرجى اختيار ملف الشعار.'
      });
    }
    const relPath = '/img/' + req.file.filename;
    await db.setSetting('logo_path', relPath);

    const rates = await db.getRates();
    const logoPath = await db.getSetting('logo_path');
    res.render('admin/dashboard', {
      user: req.session.user,
      rates,
      logoPath,
      message: 'تم رفع الشعار بنجاح.',
      error: null
    });
  } catch (err) {
    console.error(err);
    const rates = await db.getRates();
    const logoPath = await db.getSetting('logo_path');
    res.render('admin/dashboard', {
      user: req.session.user,
      rates,
      logoPath,
      message: null,
      error: 'حدث خطأ أثناء رفع الشعار.'
    });
  }
});

// تسجيل الخروج
router.post('/logout', ensureAuth, (req, res) => {
  req.session.destroy(() => {
    res.redirect('/admin/login');
  });
});

// نموذج تعديل سعر صرف
router.get('/rate/:id/edit', ensureAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const rate = await db.getRateById(id);
    if (!rate) {
      const rates = await db.getRates();
      const logoPath = await db.getSetting('logo_path');
      return res.render('admin/dashboard', {
        user: req.session.user,
        rates,
        logoPath,
        message: null,
        error: 'العنصر غير موجود.'
      });
    }
    res.render('admin/edit', { user: req.session.user, rate, error: null });
  } catch (err) {
    console.error(err);
    res.status(500).send('حدث خطأ غير متوقع.');
  }
});

// تنفيذ التعديل
router.post('/rate/:id/edit', ensureAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { currency_code, province, buy_price, sell_price } = req.body || {};
    if (!currency_code || !province || !buy_price || !sell_price) {
      return res.render('admin/edit', {
        user: req.session.user,
        rate: { id, currency_code, country_name: province, buy_price, sell_price },
        error: 'يرجى تعبئة جميع الحقول.'
      });
    }

    await db.updateRate({
      id,
      currency_code: String(currency_code).trim(),
      country_name: String(province).trim(),
      buy_price: Number(buy_price),
      sell_price: Number(sell_price)
    });

    // إعادة توجيه بعد النجاح
    return res.redirect('/admin/dashboard');
  } catch (err) {
    console.error(err);
    const rates = await db.getRates();
    const logoPath = await db.getSetting('logo_path');
    return res.render('admin/dashboard', {
      user: req.session.user,
      rates,
      logoPath,
      message: null,
      error: 'حدث خطأ أثناء التعديل.'
    });
  }
});

// الحذف (يدعم GET و POST معًا لتفادي Cannot POST)
router.all('/rate/:id/delete', ensureAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.deleteRate(id);
    return res.redirect('/admin/dashboard');
  } catch (err) {
    console.error(err);
    const rates = await db.getRates();
    const logoPath = await db.getSetting('logo_path');
    return res.render('admin/dashboard', {
      user: req.session.user,
      rates,
      logoPath,
      message: null,
      error: 'حدث خطأ أثناء الحذف.'
    });
  }
});

// حفظ/تحديث روابط التواصل
router.post('/social', ensureAuth, async (req, res) => {
  try {
    const { facebook, whatsapp, instagram, x, telegram } = req.body || {};
    await db.setSetting('social_facebook', String(facebook || '').trim());
    await db.setSetting('social_whatsapp', String(whatsapp || '').trim());
    await db.setSetting('social_instagram', String(instagram || '').trim());
    await db.setSetting('social_x', String(x || '').trim());
    await db.setSetting('social_telegram', String(telegram || '').trim());

    req.session.notice = 'تم تحديث روابط التواصل بنجاح.';
    return res.redirect('/admin/dashboard');
  } catch (err) {
    console.error(err);
    const rates = await db.getRates();
    const logoPath = await db.getSetting('logo_path');
    const social = {
      facebook: await db.getSetting('social_facebook'),
      whatsapp: await db.getSetting('social_whatsapp'),
      instagram: await db.getSetting('social_instagram'),
      x: await db.getSetting('social_x'),
      telegram: await db.getSetting('social_telegram')
    };
    return res.render('admin/dashboard', {
      user: req.session.user,
      rates,
      logoPath,
      social,
      message: null,
      error: 'حدث خطأ أثناء حفظ الروابط.'
    });
  }
});

// مسار رفع الأيقونات الاجتماعية
// إذا كان لديك سابقًا مسار رفع الأيقونات، احذفه بالكامل:
// router.post('/social/icons', ensureAuth, uploadSocialIcons.fields([...]), async (req, res) => { ... });

// تأكد أن السطر التالي هو آخر سطر في الملف بعد تعريف كل المسارات المطلوبة:
// تأكد أن هذا هو السطر الوحيد لتصدير الراوتر، واحذف أي سطر module.exports في منتصف الملف.
module.exports = router;