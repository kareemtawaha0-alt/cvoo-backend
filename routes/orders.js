const router = require('express').Router();
const auth = require('../middleware/auth');
const Order = require('../models/Order');
const multer = require('multer');
const path = require('path');

// إعداد التخزين للملفات
const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, 'uploads/'),
  filename: (_, file, cb) => cb(null, Date.now() + '-' + file.originalname),
});
const upload = multer({ storage });

// -----------------------------------------------------------------------------
// 🧾 Client creates new order
// -----------------------------------------------------------------------------
router.post('/', auth(['client']), async (req, res) => {
  const order = await Order.create({
    client: req.user.id,
    ...req.body,
    status: 'pending',
    paid: false,
  });
  res.status(201).json(order);
});

// -----------------------------------------------------------------------------
// 💳 Client fake payment simulation
// -----------------------------------------------------------------------------
router.post('/:id/pay', auth(['client']), async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, client: req.user.id });
  if (!order) return res.status(404).json({ message: 'Not found' });
  order.paid = true;
  await order.save();
  res.json({ success: true });
});

// -----------------------------------------------------------------------------
// 👤 Client: get my orders
// -----------------------------------------------------------------------------
router.get('/mine', auth(['client']), async (req, res) => {
  const orders = await Order.find({ client: req.user.id }).sort('-createdAt');
  res.json(orders);
});

// -----------------------------------------------------------------------------
// 🧑‍💻 Employee: list all orders
// -----------------------------------------------------------------------------
router.get('/', auth(['employee']), async (req, res) => {
  const { status } = req.query;
  const q = status ? { status } : {};
  const orders = await Order.find(q).populate('client', 'name email');
  res.json(orders);
});

// -----------------------------------------------------------------------------
// 📄 Employee: export as .txt file (formatted CV)
// -----------------------------------------------------------------------------
router.get('/:id/export', auth(['employee']), async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('client', 'name email');
    if (!order) return res.status(404).json({ message: 'Not found' });

    // ✅ إذا في details، استخدمها، وإلا خذ باقي الحقول من جذر الطلب
    const d = order.details && Object.keys(order.details).length > 0 ? order.details : order._doc;

    let text = `CV ORDER DETAILS\n\n`;
    text += `Client Name: ${order.client?.name || d.fullName || 'N/A'}\n`;
    text += `Client Email: ${order.client?.email || d.email || 'N/A'}\n`;
    text += `Phone: ${d.phone || 'N/A'}\n`;
    text += `LinkedIn: ${d.linkedin || 'N/A'}\n`;
    text += `City: ${d.city || 'N/A'}\n`;
    text += `Country: ${d.country || 'N/A'}\n`;
    text += `Qualification: ${d.qualification || 'N/A'}\n`;
    text += `Status: ${order.status}\n`;
    text += `Created At: ${order.createdAt ? new Date(order.createdAt).toLocaleString() : 'N/A'}\n`;
    text += `------------------------------------------\n\n`;

    // ✅ Education
    text += `EDUCATION:\n`;
    if (Array.isArray(d.education) && d.education.length > 0) {
      d.education.forEach((e, i) => {
        text += `  ${i + 1}. ${e.field || '-'} - ${e.university || '-'} (${e.start || '-'} → ${e.end || '-'})\n`;
      });
    } else text += `  None\n`;
    text += `\n`;

    // ✅ Experience
    text += `EXPERIENCE:\n`;
    if (Array.isArray(d.experience) && d.experience.length > 0) {
      d.experience.forEach((e, i) => {
        text += `  ${i + 1}. ${e.title || '-'} at ${e.company || '-'} (${e.start || '-'} → ${e.end || '-'})\n`;
      });
    } else text += `  None\n`;
    text += `\n`;

    // ✅ Lists (skills, languages, certifications, achievements, projects)
    const addList = (title, arr) => {
      text += `${title.toUpperCase()}:\n`;
      if (Array.isArray(arr) && arr.length > 0) {
        arr.forEach((v, i) => {
          text += `  ${i + 1}. ${v}\n`;
        });
      } else text += `  None\n`;
      text += `\n`;
    };

    addList('skills', d.skills);
    addList('languages', d.languages);
    addList('certifications', d.certifications);
    addList('achievements', d.achievements);
    addList('projects', d.projects);

    // ✅ Notes
    if (d.notes) {
      text += `NOTES:\n${d.notes}\n\n`;
    }

    text += `------------------------------------------\n`;
    text += `Status: ${order.status}\n`;
    text += `Order ID: ${order._id}\n`;

    // إرسال الملف
    res.setHeader('Content-Disposition', `attachment; filename="order-${order._id}.txt"`);
    res.setHeader('Content-Type', 'text/plain');
    res.send(Buffer.from(text, 'utf8'));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to export order file' });
  }
});

// -----------------------------------------------------------------------------
// 📤 Employee: upload deliverable
// -----------------------------------------------------------------------------
router.post('/:id/upload', auth(['employee']), upload.single('file'), async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Not found' });

  order.deliverableUrl = `/uploads/${path.basename(req.file.path)}`;
  order.status = 'complete';
  await order.save();

  // 🔔 Notify client via Socket.io
  const io = req.app.get('io');
  io.to(`user:${order.client}`).emit('order:update', {
    id: order._id.toString(),
    status: order.status,
    deliverableUrl: order.deliverableUrl,
  });

  res.json({ success: true, deliverableUrl: order.deliverableUrl });
});

// -----------------------------------------------------------------------------
// 🔍 Shared: get one order (client or employee)
// -----------------------------------------------------------------------------
router.get('/:id', auth(['client', 'employee']), async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Not found' });
  if (req.user.role === 'client' && order.client.toString() !== req.user.id)
    return res.status(403).json({ message: 'Forbidden' });
  res.json(order);
});

module.exports = router;


