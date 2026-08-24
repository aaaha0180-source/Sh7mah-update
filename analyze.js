export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  try {
    const { image } = req.body || {};
    if (!image || typeof image !== "string" || !image.startsWith("data:image/")) {
      return res.status(400).json({ error: "أرسل صورة صالحة للوجبة." });
    }
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        error: "مفتاح OpenAI غير مضاف للمشروع. أضف OPENAI_API_KEY في Vercel ثم أعد النشر."
      });
    }

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: process.env.OPENAI_VISION_MODEL || "gpt-5.6-luna",
        input: [{
          role: "user",
          content: [
            {
              type: "input_text",
              text: `أنت محلل أطعمة لتطبيق زبدة. حلّل صورة الوجبة بدقة، ولا تفترض أنها دجاج أو أي طعام ثابت مسبقاً.
تعرف على الطعام الظاهر فقط، وقدّم تقديراً معقولاً للسعرات والماكروز. إذا كانت الصورة غير واضحة، اختر اسماً عاماً مثل "وجبة غير واضحة" وكن محافظاً في التقدير.
أعد JSON فقط بهذا الشكل:
{"name":"اسم الوجبة","calories":0,"protein_g":0,"carbs_g":0,"fat_g":0,"items":[{"name":"اسم المكوّن","emoji":"🍽️","calories":0}]}
لا تضع markdown ولا شرحاً خارج JSON.`
            },
            { type: "input_image", image_url: image, detail: "high" }
          ]
        }]
      })
    });

    const raw = await response.text();
    let payload;
    try { payload = JSON.parse(raw); } catch { payload = null; }
    if (!response.ok) {
      const msg = payload?.error?.message || "فشل تحليل الصورة.";
      return res.status(response.status).json({ error: msg });
    }

    const text = payload?.output_text || "";
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return res.status(502).json({ error: "لم تُرجع خدمة التحليل نتيجة مفهومة." });

    const result = JSON.parse(match[0]);
    return res.status(200).json({
      name: String(result.name || "وجبة غير محددة"),
      calories: Number(result.calories || 0),
      protein_g: Number(result.protein_g || 0),
      carbs_g: Number(result.carbs_g || 0),
      fat_g: Number(result.fat_g || 0),
      items: Array.isArray(result.items) ? result.items.slice(0, 12).map(x => ({
        name: String(x?.name || "مكوّن"),
        emoji: String(x?.emoji || "🍽️"),
        calories: Number(x?.calories || 0)
      })) : []
    });
  } catch (err) {
    return res.status(500).json({ error: "تعذر تحليل الصورة حالياً. حاول مرة أخرى." });
  }
}
