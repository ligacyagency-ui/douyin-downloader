import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

const RAPID_API_KEY = '471cb1c631msh37814696646a182p1a0f56jsnc1f84a9e9768';
const RAPID_API_HOST = 'douyin-api-new.p.rapidapi.com';

app.post('/api/scan', async (req, res) => {
  const { url, maxVideos } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });

  try {
    const redirectRes = await fetch(url);
    const resolvedUrl = redirectRes.url || url;
    
    const urlObj = new URL(resolvedUrl);
    const pathParts = urlObj.pathname.split('/');
    let secUserId = urlObj.searchParams.get('sec_uid');
    
    if (!secUserId && resolvedUrl.includes('/user/')) {
        const userIndex = pathParts.indexOf('user');
        if (userIndex !== -1 && pathParts[userIndex + 1]) {
            secUserId = pathParts[userIndex + 1];
        }
    }

    if (!secUserId) {
      return res.status(400).json({ error: 'Không tìm thấy ID người dùng (sec_uid).' });
    }

    const response = await fetch(`https://${RAPID_API_HOST}/v1/social/douyin/app/user/post`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-rapidapi-host': RAPID_API_HOST,
        'x-rapidapi-key': RAPID_API_KEY
      },
      body: JSON.stringify({
        sec_user_id: secUserId,
        count: maxVideos || 50,
        max_cursor: "0"
      })
    });

    const data = await response.json();
    if (data.error || !data.aweme_list) {
      return res.status(500).json({ error: 'Lỗi tải danh sách video: Dịch vụ bị chặn hoặc Key lỗi.' });
    }

    const items = data.aweme_list || [];
    const authorName = items.length > 0 && items[0].author ? items[0].author.nickname : 'Unknown Creator';
    
    const formattedVideos = items.map(video => {
      const playUrl = video.video?.play_addr?.url_list?.[0] || video.video?.download_addr?.url_list?.[0];
      const views = video.statistics?.play_count ? (video.statistics.play_count / 1000).toFixed(1) + 'K' : '0K';
      const likes = video.statistics?.digg_count ? (video.statistics.digg_count / 1000).toFixed(1) + 'K' : '0K';
      const rawDur = video.video?.duration || 0;
      const durationSeconds = Math.floor(rawDur / 1000);
      const m = Math.floor(durationSeconds / 60);
      const s = (durationSeconds % 60).toString().padStart(2, '0');
      const desc = video.desc || 'Video không tiêu đề';
      const cover = video.video?.cover?.url_list?.[0] || video.video?.dynamic_cover?.url_list?.[0];

      return {
        id: video.aweme_id,
        title: desc,
        views: views,
        likes: likes,
        duration: `${m}:${s}`,
        thumbnail: cover,
        downloadUrl: playUrl
      };
    });

    res.json({
      channelName: `@${authorName}`,
      videoCount: formattedVideos.length,
      videos: formattedVideos
    });
  } catch (error) {
    res.status(500).json({ error: error.message || 'Lỗi hệ thống khi gọi Proxy.' });
  }
});

// Proxy endpoint for downloading video directly to bypass CORS
app.get('/api/download', async (req, res) => {
  const videoUrl = req.query.url;
  if (!videoUrl) return res.status(400).send('URL missing');
  
  try {
    const videoRes = await fetch(videoUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.douyin.com/'
      }
    });
    
    if (!videoRes.ok) {
      return res.status(500).send('Không thể tải video từ server Douyin');
    }
    
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Disposition', 'attachment; filename="douyin_video.mp4"');
    
    const arrayBuffer = await videoRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    res.send(buffer);
  } catch (err) {
    console.error('Download error:', err);
    res.status(500).send('Error downloading video');
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`🚀 Douyin API Proxy server is running on http://localhost:${PORT}`);
});
