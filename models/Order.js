const mongoose = require('mongoose');

// 🔹 هيكل فرعي للعناصر المركّبة (Education / Experience)
const SubDoc = new mongoose.Schema(
  {
    title: String,
    level: String,
    fieldOfStudy: String,
    university: String,
    startDate: String,
    endDate: String,
    company: String,
    description: String,
    link: String,
  },
  { _id: false }
);

// 🔹 سكيمة الطلب الكامل
const OrderSchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // ✅ معلومات التواصل (كما يعبّيها العميل من Flutter)
    fullName: String,
    email: String,
    phone: String,
    linkedin: String,
    city: String,
    country: String,
    qualification: String,

    // ✅ الأقسام المفصّلة
    education: [
      {
        field: String,
        university: String,
        start: String,
        end: String,
      },
    ],
    experience: [
      {
        title: String,
        company: String,
        start: String,
        end: String,
      },
    ],

    // ✅ باقي القوائم (Strings فقط)
    skills: [String],
    languages: [String],
    achievements: [String],
    certifications: [String],
    projects: [String],

    notes: String,

    // 🔹 معلومات إضافية
    price: { type: Number, default: 10 },
    paid: { type: Boolean, default: false },
    status: { type: String, enum: ['pending', 'complete'], default: 'pending' },
    deliverableUrl: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', OrderSchema);
