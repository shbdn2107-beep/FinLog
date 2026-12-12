import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada panel Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '12mb' }));

  app.post('/api/ai/parse-chat', async (req, res) => {
    try {
      const {
        text,
        cards = [],
        categories = [],
        incomeCategories = [],
      } = req.body ?? {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'Teks catatan transaksi tidak boleh kosong.' });
        return;
      }

      const ai = getGeminiClient();
      const todayISO = new Date().toISOString().slice(0, 10);
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analisis catatan keuangan berbahasa Indonesia berikut menjadi daftar transaksi terstruktur (bisa 1 transaksi atau banyak transaksi sekaligus).\nTanggal hari ini: ${todayISO}\nDaftar kartu/akun tersedia: ${JSON.stringify(cards)}\nDaftar kategori pengeluaran: ${JSON.stringify(categories)}\nDaftar kategori pemasukan: ${JSON.stringify(incomeCategories)}\n\nCatatan pengguna: "${text.trim()}"`,
        config: {
          systemInstruction:
            'Anda adalah asisten pencatat keuangan FinLog. Pengguna bisa menuliskan satu atau BANYAK transaksi sekaligus dalam satu pesan (dipisah koma, baris baru, kata sambung "lalu/dan/terus"). Ekstrak SETIAP transaksi menjadi item terpisah di array "transactions". Pilih nama kartu/akun yang paling cocok dari daftar (atau "Tunai / Lainnya" jika tidak disebut). Pilih kategori yang sesuai dari daftar pengeluaran atau pemasukan. Pastikan nominal dalam Rupiah penuh (contoh: 50rb -> 50000, 1.5jt -> 1500000).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              transactions: {
                type: Type.ARRAY,
                description: 'Daftar semua transaksi yang terdeteksi dari catatan pengguna (minimal 1 item).',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: {
                      type: Type.STRING,
                      enum: ['expense', 'income'],
                      description: 'Jenis transaksi: expense untuk pengeluaran, income untuk pemasukan.',
                    },
                    amount: {
                      type: Type.NUMBER,
                      description: 'Nominal transaksi dalam angka penuh tanpa pemisah ribuan.',
                    },
                    title: {
                      type: Type.STRING,
                      description: 'Nama merchant atau deskripsi singkat transaksi.',
                    },
                    category: {
                      type: Type.STRING,
                      description: 'Kategori utama yang paling sesuai.',
                    },
                    subcategory: {
                      type: Type.STRING,
                      description: 'Subkategori singkat dalam bahasa Indonesia.',
                    },
                    cardName: {
                      type: Type.STRING,
                      description: 'Nama kartu atau akun pembayaran yang digunakan.',
                    },
                    dateISO: {
                      type: Type.STRING,
                      description: 'Tanggal transaksi dalam format YYYY-MM-DD.',
                    },
                  },
                  required: ['type', 'amount', 'title', 'category', 'cardName', 'dateISO'],
                },
              },
              replyNote: {
                type: Type.STRING,
                description: 'Ringkasan singkat konfirmasi jumlah dan detail transaksi dalam bahasa Indonesia.',
              },
            },
            required: ['transactions', 'replyNote'],
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal memproses catatan chat.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/scan-receipt', async (req, res) => {
    try {
      const { imageBase64, mimeType, cards = [], categories = [] } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Gambar struk atau tangkapan layar wajib disertakan.' });
        return;
      }

      const ai = getGeminiClient();
      const todayISO = new Date().toISOString().slice(0, 10);
      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: typeof mimeType === 'string' && mimeType ? mimeType : 'image/jpeg',
                data: cleanBase64,
              },
            },
            {
              text: `Ekstrak informasi transaksi dari gambar struk/bukti pembayaran ini. Tanggal hari ini: ${todayISO}. Daftar kartu tersedia: ${JSON.stringify(cards)}. Daftar kategori tersedia: ${JSON.stringify(categories)}.`,
            },
          ],
        },
        config: {
          systemInstruction:
            'Anda adalah pemindai struk dan bukti transfer cerdas untuk aplikasi FinLog. Baca nama toko/merchant, total pembayaran akhir, tanggal transaksi (YYYY-MM-DD), metode pembayaran/kartu yang cocok, serta kategori pengeluaran dalam bahasa Indonesia.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: {
                type: Type.STRING,
                enum: ['expense', 'income'],
              },
              amount: {
                type: Type.NUMBER,
              },
              title: {
                type: Type.STRING,
              },
              category: {
                type: Type.STRING,
              },
              subcategory: {
                type: Type.STRING,
              },
              cardName: {
                type: Type.STRING,
              },
              dateISO: {
                type: Type.STRING,
              },
              summary: {
                type: Type.STRING,
              },
            },
            required: ['type', 'amount', 'title', 'category', 'cardName', 'dateISO', 'summary'],
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Gagal memindai gambar struk.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FinLog server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
