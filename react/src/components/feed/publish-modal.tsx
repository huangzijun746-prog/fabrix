import { useState, useRef, useEffect } from 'react';
import { X, Plus, Loader2, Sparkles, Shirt, Check } from 'lucide-react';
import { uploadImage } from '@/api/upload';
import { postFeedItem } from '@/api/feed';
import { getWardrobeItems } from '@/api/wardrobe';
import type { WardrobeItem } from '@/api/types';
import { toast } from '@/components/toast';
import AiImageGenerator from '@/components/studio/ai-image-generator';

interface PublishModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  /** 预填内容：从收藏搭配发布时带上整套图与说明 */
  initial?: { images?: string[]; title?: string; desc?: string; topics?: string[] };
}

const MAX_IMAGES = 9;
const QUICK_TOPICS = ['潮流', '极简', '街头', '通勤', '日常OOTD', '约会穿搭'];

export default function PublishModal({ isOpen, onClose, onSuccess, initial }: PublishModalProps) {
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [topics, setTopics] = useState<string[]>([]);
  const [topicInput, setTopicInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showAiGen, setShowAiGen] = useState(false);
  const [showWardrobe, setShowWardrobe] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── 从衣橱挑选 ─────────────────────────────────────────────
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [wardrobeLoading, setWardrobeLoading] = useState(false);
  const [pickedIds, setPickedIds] = useState<string[]>([]);

  // 打开挑选面板时拉取衣橱（每次打开重置选择）
  useEffect(() => {
    if (!showWardrobe) return;
    setPickedIds([]);
    setWardrobeLoading(true);
    getWardrobeItems('all')
      .then(setWardrobe)
      .catch(() => toast('衣橱加载失败，请重试', 'error'))
      .finally(() => setWardrobeLoading(false));
  }, [showWardrobe]);

  // 打开时用传入内容预填（每次打开都重置，避免残留上一次的草稿）
  const initialKey = `${isOpen}|${initial?.title ?? ''}|${initial?.images?.[0] ?? ''}`;
  useEffect(() => {
    if (!isOpen) return;
    setTitle(initial?.title ?? '');
    setDesc(initial?.desc ?? '');
    setTopics(initial?.topics ?? []);
    setImages(initial?.images ?? []);
    setTopicInput('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialKey]);

  if (!isOpen) return null;

  const handleAddTopic = () => {
    const val = topicInput.trim();
    if (val && !topics.includes(val) && topics.length < 10) {
      setTopics([...topics, val]);
      setTopicInput('');
    }
  };

  const handleRemoveTopic = (topic: string) => {
    setTopics(topics.filter(t => t !== topic));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (images.length + files.length > MAX_IMAGES) {
      toast(`最多上传 ${MAX_IMAGES} 张图片`, 'error');
      return;
    }

    setUploading(true);
    try {
      const uploads = files.map(file => uploadImage(file));
      const urls = await Promise.all(uploads);
      setImages(prev => [...prev, ...urls]);
    } catch (err) {
      toast('上传失败，请重试', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
  };

  /** 从衣橱选入：勾选/取消，图片直接取衣物图 */
  const togglePickItem = (item: WardrobeItem) => {
    setPickedIds((prev) => {
      const on = prev.includes(item.id);
      if (on) return prev.filter((id) => id !== item.id);
      // 选入时若已超出上限则不再加入
      if (images.length + prev.length >= MAX_IMAGES) {
        toast(`最多 ${MAX_IMAGES} 张图片`, 'error');
        return prev;
      }
      return [...prev, item.id];
    });
  };

  /** 把衣橱里勾选的衣服加入图片集，并用第一件的名称补标题 */
  const handleWardrobeConfirm = () => {
    const items = wardrobe.filter((w) => pickedIds.includes(w.id));
    if (items.length === 0) {
      setShowWardrobe(false);
      return;
    }
    setImages((prev) => {
      const room = MAX_IMAGES - prev.length;
      const added = items.slice(0, Math.max(room, 0)).map((w) => w.image);
      return [...prev, ...added];
    });
    if (!title.trim() && items[0]) setTitle(items[0].title);
    setShowWardrobe(false);
  };

  const handleSubmit = async () => {
    if (images.length === 0) {
      toast('请至少上传一张图片', 'error');
      return;
    }
    if (!title.trim()) {
      toast('请填写标题', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await postFeedItem({
        images,
        title: title.trim(),
        desc: desc.trim() || undefined,
        topics: topics.length ? topics : undefined,
      });
      toast('发布成功', 'info');
      // Reset form
      setTitle('');
      setDesc('');
      setTopics([]);
      setImages([]);
      onSuccess();
      onClose();
    } catch (err) {
      toast('发布失败，请重试', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-t-2xl lg:rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-neutral-100 px-4 py-3 flex items-center justify-between">
          <h3 className="text-base font-semibold">发布到时尚社区</h3>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-neutral-100">
            <X size={20} />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Image upload */}
          <div>
            <label className="text-sm font-medium text-neutral-700">图片 <span className="text-red-500">*</span></label>
            <div className="mt-2 flex flex-wrap gap-2">
              {images.map((url, idx) => (
                <div key={idx} className="relative w-20 h-20 rounded-lg overflow-hidden bg-neutral-100">
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button
                    onClick={() => handleRemoveImage(idx)}
                    className="absolute top-1 right-1 w-5 h-5 bg-black/50 rounded-full flex items-center justify-center"
                  >
                    <X size={12} className="text-white" />
                  </button>
                </div>
              ))}
              {images.length < MAX_IMAGES && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="w-20 h-20 rounded-lg border-2 border-dashed border-neutral-300 flex flex-col items-center justify-center gap-1 hover:border-neutral-400 transition-colors"
                >
                  {uploading ? (
                    <Loader2 size={20} className="animate-spin text-neutral-400" />
                  ) : (
                    <>
                      <Plus size={20} className="text-neutral-400" />
                      <span className="text-[10px] text-neutral-400">上传</span>
                    </>
                  )}
                </button>
              )}
              {images.length < MAX_IMAGES && (
                <button
                  onClick={() => setShowWardrobe(true)}
                  className="w-20 h-20 rounded-lg border-2 border-dashed border-neutral-200 bg-neutral-50 flex flex-col items-center justify-center gap-1 hover:border-neutral-400 transition-colors"
                >
                  <Shirt size={20} className="text-neutral-400" />
                  <span className="text-[10px] text-neutral-400">从衣橱选</span>
                </button>
              )}
              {images.length < MAX_IMAGES && (
                <button
                  onClick={() => setShowAiGen(true)}
                  className="w-20 h-20 rounded-lg border-2 border-dashed border-neutral-200 bg-neutral-50 flex flex-col items-center justify-center gap-1 hover:border-neutral-400 transition-colors"
                >
                  <Sparkles size={20} className="text-neutral-400" />
                  <span className="text-[10px] text-neutral-400">AI 生图</span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageUpload}
                className="hidden"
              />
            </div>
            <p className="text-xs text-neutral-400 mt-1">最多 {MAX_IMAGES} 张，支持多选</p>
          </div>

          {/* Title */}
          <div>
            <label className="text-sm font-medium text-neutral-700">标题 <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              maxLength={200}
              placeholder="分享你的穿搭灵感..."
              className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent"
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-sm font-medium text-neutral-700">描述</label>
            <textarea
              value={desc}
              onChange={e => setDesc(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="写下你的搭配心得..."
              className="mt-1 w-full px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent resize-none"
            />
          </div>

          {/* Topics */}
          <div>
            <label className="text-sm font-medium text-neutral-700">风格频道与话题标签</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5 mb-2.5">
              {QUICK_TOPICS.map((preset) => {
                const selected = topics.includes(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      selected
                        ? handleRemoveTopic(preset)
                        : topics.length < 10 && setTopics([...topics, preset])
                    }
                    className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                      selected
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-neutral-50 text-neutral-500 border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    #{preset}
                  </button>
                );
              })}
            </div>
            {topics.filter((t) => !QUICK_TOPICS.includes(t)).length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {topics
                  .filter((t) => !QUICK_TOPICS.includes(t))
                  .map(topic => (
                    <span key={topic} className="inline-flex items-center gap-1 px-2 py-1 bg-neutral-100 rounded-full text-xs">
                      #{topic}
                      <button type="button" onClick={() => handleRemoveTopic(topic)} className="hover:text-red-500">
                        <X size={12} />
                      </button>
                    </span>
                  ))}
              </div>
            )}
            <div className="flex gap-2">
              <input
                type="text"
                value={topicInput}
                onChange={e => setTopicInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAddTopic()}
                placeholder="输入话题，按回车添加"
                className="flex-1 px-3 py-1.5 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 text-sm"
              />
              <button
                onClick={handleAddTopic}
                className="px-3 py-1.5 bg-neutral-100 rounded-lg text-sm hover:bg-neutral-200"
              >
                添加
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white border-t border-neutral-100 p-4 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2 rounded-full border border-neutral-300 text-neutral-600 hover:bg-neutral-50"
          >
            取消
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || images.length === 0 || !title.trim()}
            className="flex-1 py-2 rounded-full bg-neutral-900 text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-neutral-800"
          >
            {submitting ? <Loader2 size={16} className="animate-spin mx-auto" /> : '发布'}
          </button>
        </div>
      </div>

      {showAiGen && (
        <AiImageGenerator
          onGenerated={(url) => {
            setImages((prev) => (prev.length >= MAX_IMAGES ? prev : [...prev, url]));
            setShowAiGen(false);
          }}
          onClose={() => setShowAiGen(false)}
        />
      )}

      {showWardrobe && (
        <div className="fixed inset-0 z-[60] flex items-end lg:items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-t-2xl lg:rounded-2xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden">
            <div className="shrink-0 bg-white border-b border-neutral-100 px-4 py-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold">从衣橱选衣物</h3>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  已选 {pickedIds.length} 件 · 还能加 {Math.max(MAX_IMAGES - images.length - pickedIds.length, 0)} 张
                </p>
              </div>
              <button onClick={() => setShowWardrobe(false)} className="p-1 rounded-full hover:bg-neutral-100">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {wardrobeLoading ? (
                <div className="py-16 flex items-center justify-center">
                  <Loader2 size={22} className="animate-spin text-neutral-300" />
                </div>
              ) : wardrobe.length === 0 ? (
                <p className="py-16 text-center text-xs text-neutral-400">
                  衣橱还是空的，先去添加几件衣服吧
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {wardrobe.map((w) => {
                    const on = pickedIds.includes(w.id);
                    return (
                      <button
                        key={w.id}
                        onClick={() => togglePickItem(w)}
                        className={`group relative aspect-square rounded-xl overflow-hidden border-2 transition-all ${
                          on ? 'border-neutral-900' : 'border-transparent hover:border-neutral-200'
                        }`}
                      >
                        <img src={w.image} alt={w.title} className="w-full h-full object-cover" />
                        {on && (
                          <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-neutral-900 text-white flex items-center justify-center">
                            <Check size={11} />
                          </span>
                        )}
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent text-white text-[9px] px-1.5 pt-3 pb-1 text-left line-clamp-1">
                          {w.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="shrink-0 bg-white border-t border-neutral-100 p-4 flex gap-3">
              <button
                onClick={() => setShowWardrobe(false)}
                className="flex-1 py-2 rounded-full border border-neutral-300 text-neutral-600 hover:bg-neutral-50"
              >
                取消
              </button>
              <button
                onClick={handleWardrobeConfirm}
                disabled={pickedIds.length === 0}
                className="flex-1 py-2 rounded-full bg-neutral-900 text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-neutral-800"
              >
                加入图片
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
