import { useState, useRef, useCallback } from 'react';
import { Camera, Check, X, Loader2 } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import { updateProfile, uploadAvatar } from '@/api/user';

export default function ProfileHeader() {
  const { user, updateUser } = useAuthStore();
  const [editingNick, setEditingNick] = useState(false);
  const [nick, setNick] = useState(user?.nickname ?? '');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const saveNickname = useCallback(async () => {
    const trimmed = nick.trim();
    if (!trimmed || trimmed === user?.nickname) {
      setNick(user?.nickname ?? '');
      setEditingNick(false);
      return;
    }
    try {
      const updated = await updateProfile({ nickname: trimmed });
      updateUser({ nickname: updated.nickname });
    } catch { setNick(user?.nickname ?? ''); }
    setEditingNick(false);
  }, [nick, user?.nickname, updateUser]);

  const handleAvatarChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAvatar(file);
      await updateProfile({ avatar: url });
      updateUser({ avatar: url });
    } catch { /* handled by global */ }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  }, [updateUser]);

  return (
    <div className="bg-white border-b border-neutral-100">
      <div className="px-6 lg:px-8 pt-6 pb-5">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <div className="w-16 h-16 rounded-2xl bg-neutral-100 flex items-center justify-center overflow-hidden">
              {uploading ? (
                <Loader2 size={20} className="text-neutral-400 animate-spin" />
              ) : user?.avatar ? (
                <img src={user.avatar} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl font-bold text-neutral-400">{(user?.nickname ?? '我')[0]}</span>
              )}
            </div>
            <button
              onClick={() => fileRef.current?.click()}
              className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-neutral-900 text-white flex items-center justify-center shadow-sm"
            >
              <Camera size={11} />
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
          </div>

          <div className="flex-1 min-w-0">
            {editingNick ? (
              <div className="flex items-center gap-1.5">
                <input
                  value={nick}
                  onChange={(e) => setNick(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && saveNickname()}
                  autoFocus
                  maxLength={50}
                  className="text-base font-semibold bg-neutral-100 rounded-lg px-2 py-1 outline-none w-36"
                />
                <button onClick={saveNickname} className="w-6 h-6 rounded-full bg-neutral-900 text-white flex items-center justify-center">
                  <Check size={11} />
                </button>
                <button onClick={() => { setNick(user?.nickname ?? ''); setEditingNick(false); }} className="w-6 h-6 rounded-full bg-neutral-100 text-neutral-500 flex items-center justify-center">
                  <X size={11} />
                </button>
              </div>
            ) : (
              <button onClick={() => setEditingNick(true)} className="text-left">
                <p className="text-base font-semibold text-neutral-900 hover:text-neutral-500 transition-colors">
                  {user?.nickname ?? '未设置昵称'}
                </p>
              </button>
            )}
            <p className="text-xs text-neutral-400 mt-0.5">{user?.phone}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
