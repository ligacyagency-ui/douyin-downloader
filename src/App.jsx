import React, { useState } from 'react';
import { Search, Download, Video, Loader2, Play, CheckCircle2, AlertCircle, Settings, CheckSquare, Square } from 'lucide-react';
import './index.css';

function App() {
  const [url, setUrl] = useState('');
  const [maxVideos, setMaxVideos] = useState(50);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  const [results, setResults] = useState(null);
  
  const [selectedVideos, setSelectedVideos] = useState(new Set());
  const [downloading, setDownloading] = useState(new Set());
  const [downloaded, setDownloaded] = useState(new Set());
  const [toasts, setToasts] = useState([]);

  const addToast = (message, type = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const handleScan = async () => {
    if (!url) {
      addToast('Vui lòng nhập link kênh Douyin!', 'error');
      return;
    }

    setIsLoading(true);
    setResults(null);
    setSelectedVideos(new Set());
    setDownloading(new Set());
    setDownloaded(new Set());

    setLoadingText('Đang truy cập kênh thông qua Proxy API...');
    
    try {
      const apiUrl = import.meta.env.DEV ? 'http://localhost:3001/api/scan' : '/api/scan';
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, maxVideos })
      });

      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Server proxy lỗi');
      }

      setResults(data);
      const allIds = new Set(data.videos.map(v => v.id));
      setSelectedVideos(allIds);
      addToast(`Quét thành công ${data.videos.length} video của ${data.channelName}`);
      
    } catch (err) {
      addToast(`Lỗi quét: ${err.message}`, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSelectAll = () => {
    if (!results) return;
    if (selectedVideos.size === results.videos.length) {
      setSelectedVideos(new Set());
    } else {
      setSelectedVideos(new Set(results.videos.map(v => v.id)));
    }
  };

  const toggleSelectVideo = (id) => {
    const newSelected = new Set(selectedVideos);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedVideos(newSelected);
  };

  const handleDownloadSingle = async (video) => {
    if (!video.downloadUrl) {
      addToast('Video này không có link tải hợp lệ', 'error');
      return;
    }
    
    setDownloading(prev => new Set(prev).add(video.id));
    
    try {
      const downloadPath = `/api/download?url=${encodeURIComponent(video.downloadUrl)}`;
      const proxyUrl = import.meta.env.DEV ? `http://localhost:3001${downloadPath}` : downloadPath;
      const res = await fetch(proxyUrl);
      
      if (!res.ok) {
        throw new Error('Server chặn request CORS');
      }

      const blob = await res.blob();
      if (blob.size === 0) {
        throw new Error('Tệp tải về bị rỗng (0 bytes)!');
      }

      const urlObject = window.URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = urlObject;
      a.download = `Douyin_${video.id}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(urlObject);
      
      setDownloaded(prev => new Set(prev).add(video.id));
      addToast('Tải video thành công: ' + video.id);
    } catch (err) {
      addToast(`Tải video lỗi: ${err.message}`, 'error');
    } finally {
      setDownloading(prev => {
        const next = new Set(prev);
        next.delete(video.id);
        return next;
      });
    }
  };

  const downloadSelected = async () => {
    if (!results || selectedVideos.size === 0) {
      return;
    }
    const videosToDownload = results.videos.filter(v => selectedVideos.has(v.id) && !downloaded.has(v.id));
    addToast(`Bắt đầu tải xuống ${videosToDownload.length} video, việc này sẽ tốn thời gian...`);
    
    for (const vid of videosToDownload) {
      await handleDownloadSingle(vid);
    }
  };

  return (
    <>
      <div className="bg-orbs">
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>
        <div className="orb orb-3"></div>
      </div>

      <div className="app-container">
        <header className="header" style={{ paddingBottom: '1rem', marginBottom: '2rem' }}>
          <h1>Douyin Exporter (Real API)</h1>
          <p>Tải video gốc trực tiếp từ kênh Douyin (Không Watermark) qua hệ thống Proxy.</p>
        </header>

        <main>
          <div className="glass-panel">
            <div className="input-container" style={{ marginBottom: '1rem' }}>
              <div className="input-wrapper">
                <Search size={22} />
                <input
                  type="text"
                  className="url-input"
                  placeholder="Dán link kênh Douyin (VD: https://v.douyin.com/ouYPAgFX-qM/)"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  disabled={isLoading}
                />
              </div>
              <button 
                className="btn btn-primary" 
                onClick={handleScan}
                disabled={isLoading}
              >
                {isLoading ? (
                  <><Loader2 className="loading-spinner" /> <span>Đang quét...</span></>
                ) : (
                  <><Search size={20} /> <span>Quét Thật</span></>
                )}
              </button>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', color: 'var(--text-muted)' }}>
              <Settings size={18} />
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                Số lượng tối đa:
                <input 
                  type="number" 
                  min="1" 
                  max="1000" 
                  value={maxVideos} 
                  onChange={e => setMaxVideos(Number(e.target.value))}
                  style={{ width: '80px', padding: '0.5rem', borderRadius: '8px', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: 'white' }}
                />
                video
              </label>
            </div>

            {isLoading && (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)', marginTop: '2rem', animation: 'pulse 2s infinite' }}>
                <p>{loadingText}</p>
              </div>
            )}
          </div>

          {results && (
            <div className="results-area slide-up">
              <div className="results-header" style={{ flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
                  <div className="stats-card">
                    <div>
                      <div className="stat-label">Kênh Thật</div>
                      <div className="stat-value" style={{ color: '#a855f7', fontSize: '1.2rem' }}>{results.channelName}</div>
                    </div>
                  </div>
                  <div className="stats-card">
                    <div>
                      <div className="stat-label">Tìm thấy</div>
                      <div className="stat-value" style={{ fontSize: '1.2rem' }}>{results.videoCount} / {maxVideos} Videos</div>
                    </div>
                  </div>
                  <div className="stats-card" style={{ cursor: 'pointer' }} onClick={toggleSelectAll}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                      {selectedVideos.size === results.videos.length ? (
                        <CheckSquare size={28} color="#a855f7" />
                      ) : (
                        <Square size={28} color="var(--text-muted)" />
                      )}
                      <div>
                        <div className="stat-label">Cần tải</div>
                        <div className="stat-value" style={{ fontSize: '1.2rem' }}>{selectedVideos.size} video</div>
                      </div>
                    </div>
                  </div>
                </div>

                <button 
                  className="btn btn-primary" 
                  onClick={downloadSelected}
                  disabled={selectedVideos.size === 0}
                  style={{ background: selectedVideos.size > 0 ? 'linear-gradient(135deg, #10b981, #059669)' : 'gray' }}
                >
                  <Download size={20} />
                  <span>Tải thẳng mp4 về máy</span>
                </button>
              </div>

              <div className="videos-grid">
                {results.videos.map(video => (
                  <div 
                    key={video.id} 
                    className="video-card" 
                    style={{ borderColor: selectedVideos.has(video.id) ? '#a855f7' : 'var(--glass-border)', borderWidth: selectedVideos.has(video.id) ? '2px' : '1px' }}
                  >
                    <div className="thumbnail-wrapper" onClick={() => toggleSelectVideo(video.id)} style={{ cursor: 'pointer' }}>
                      <img src={video.thumbnail} alt={video.title} className="video-thumbnail" loading="lazy" />
                      
                      {selectedVideos.has(video.id) && (
                        <div style={{ position: 'absolute', inset: 0, background: 'rgba(168, 85, 247, 0.2)' }}></div>
                      )}
                      
                      <div style={{ position: 'absolute', top: '10px', left: '10px', zIndex: 10, background: 'rgba(0,0,0,0.5)', borderRadius: '6px', padding: '4px' }}>
                        {selectedVideos.has(video.id) ? (
                          <CheckSquare color="#a855f7" size={24} />
                        ) : (
                          <Square color="white" size={24} />
                        )}
                      </div>

                      <div className="play-overlay">
                        <Play fill="white" />
                      </div>
                      <div style={{ position: 'absolute', bottom: '10px', right: '10px', background: 'rgba(0,0,0,0.7)', padding: '4px 8px', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 'bold' }}>
                        {video.duration}
                      </div>
                    </div>
                    
                    <div className="video-info">
                      <h3 className="video-title" title={video.title}>{video.title || "Không có tiêu đề"}</h3>
                      <div className="video-meta">
                        <span>👁️ {video.views}</span>
                        <span>❤️ {video.likes}</span>
                      </div>
                      
                      <div className="video-actions">
                        {downloaded.has(video.id) ? (
                          <button className="btn-small btn-success" disabled>
                            <CheckCircle2 size={16} /> Đã tải
                          </button>
                        ) : (
                          <button 
                            className="btn-small btn-download" 
                            onClick={(e) => { e.stopPropagation(); handleDownloadSingle(video); }}
                            disabled={downloading.has(video.id)}
                          >
                            {downloading.has(video.id) ? (
                              <><Loader2 size={16} className="loading-spinner" /> Tải mp4...</>
                            ) : (
                              <><Download size={16} /> Nhận Video</>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className="toast" style={{ borderColor: toast.type === 'error' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.3)' }}>
            {toast.type === 'error' ? <AlertCircle color="#ef4444" size={20} /> : <CheckCircle2 color="#10b981" size={20} />}
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </>
  );
}

export default App;
