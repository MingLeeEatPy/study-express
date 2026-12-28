import React, { useMemo, useState } from 'react';
import { Dices, Plus, RotateCcw, Settings2, Trash2, X } from 'lucide-react';
import { LIBRARY_NOURISH_LIST } from '../lib/nourish';
import type { AppState, NourishItem } from '../types';

interface Props {
  open: boolean;
  state: AppState;
  picked: NourishItem | null;
  onPick: (item: NourishItem) => void;
  onUpdateNourish: (next: AppState['nourish']) => void;
  onClose: () => void;
}

export const NourishModal: React.FC<Props> = ({
  open,
  state,
  picked,
  onPick,
  onUpdateNourish,
  onClose
}) => {
  const [manage, setManage] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newTip, setNewTip] = useState('3 分钟');
  const [newCat, setNewCat] = useState<'rest' | 'move'>('rest');
  const [newDur, setNewDur] = useState<'5' | 'long'>('5');

  const nourish = state.nourish;
  const pool = useMemo(() => {
    const offSet = new Set(nourish.off || []);
    return (nourish.list || []).filter((item) => {
      if (offSet.has(item.id)) return false;
      if (item.dur !== nourish.dur) return false;
      if (nourish.cat !== 'all' && item.cat !== nourish.cat) return false;
      return true;
    });
  }, [nourish]);

  if (!open) return null;

  const roll = () => {
    if (!pool.length) return;
    setRolling(true);
    setTimeout(() => {
      const candidates = pool.length > 1 && picked ? pool.filter((x) => x.id !== picked.id) : pool;
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      onPick(chosen);
      setRolling(false);
    }, 280);
  };

  const addCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const item: NourishItem = {
      id: `c_${Date.now()}`,
      cat: newCat,
      dur: newDur,
      name: newName.trim(),
      desc: newDesc.trim() || '自定义滋养活动',
      tip: newTip.trim() || '5 分钟',
      custom: true
    };
    onUpdateNourish({ ...nourish, list: [...nourish.list, item] });
    setNewName('');
    setNewDesc('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#1B2529]/90 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-3xl bg-[#243238] border border-white/15 text-white shadow-2xl overflow-hidden">
        <div className="px-6 py-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2">
            <Dices className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-base">番茄休息滋养站</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setManage((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" />
              {manage ? '返回抽签' : '管理清单'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {!manage ? (
          <div className="p-6 space-y-6 text-center">
            {/* Filters */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <div className="inline-flex p-1 rounded-xl bg-black/25">
                {[
                  { id: '5', label: '5 分钟短休' },
                  { id: 'long', label: '30 分钟长休' }
                ].map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onUpdateNourish({ ...nourish, dur: d.id as '5' | 'long' })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      nourish.dur === d.id ? 'bg-emerald-500 text-white' : 'text-white/70'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex p-1 rounded-xl bg-black/25">
                {[
                  { id: 'all', label: '全部' },
                  { id: 'rest', label: '☕ 放松休息' },
                  { id: 'move', label: '💪 运动零食' }
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onUpdateNourish({ ...nourish, cat: c.id as 'all' | 'rest' | 'move' })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      nourish.cat === c.id ? 'bg-amber-400 text-[#1F2A2E]' : 'text-white/70'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Result Card */}
            <div
              className={`p-8 rounded-3xl bg-gradient-to-br from-white/12 to-white/5 border border-white/15 transition-transform ${
                rolling ? 'scale-95 opacity-70' : 'scale-100'
              }`}
            >
              <div className="text-5xl mb-3">
                {picked ? (picked.cat === 'move' ? '💪' : '☕') : '🎲'}
              </div>
              <h4 className="text-2xl font-extrabold tracking-tight">
                {picked ? picked.name : '投个骰子，决定这几分钟怎么回血'}
              </h4>
              <p className="text-sm text-white/80 mt-2 max-w-md mx-auto">
                {picked ? picked.desc : `当前可选池共 ${pool.length} 项滋养活动`}
              </p>
              {picked && (
                <div className="mt-4 inline-block px-3.5 py-1 rounded-full bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-xs font-bold">
                  建议：{picked.tip}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={roll}
              disabled={!pool.length}
              className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-[#E85D4A] to-[#F59E0B] hover:brightness-110 text-white font-bold text-sm shadow-lg inline-flex items-center gap-2 cursor-pointer"
            >
              <Dices className={`w-4 h-4 ${rolling ? 'animate-spin' : ''}`} />
              {picked ? '再骰一次' : '投骰子抽一个'}
            </button>
          </div>
        ) : (
          <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/25 text-xs">
              <span className="text-emerald-100">📚 适合图书馆的安静滋养清单（共 {LIBRARY_NOURISH_LIST.length} 项，无尴尬大动作）</span>
              <button
                type="button"
                onClick={() => {
                  const customs = nourish.list.filter((x) => x.custom);
                  onUpdateNourish({ ...nourish, list: [...LIBRARY_NOURISH_LIST, ...customs], off: [] });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white font-bold shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> 一键更新
              </button>
            </div>

            <form onSubmit={addCustom} className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2.5 text-xs">
              <div className="font-bold text-amber-300">添加自定义滋养活动</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="活动名称"
                  className="px-3 py-2 rounded-xl bg-black/25 border border-white/15 outline-none"
                />
                <input
                  value={newTip}
                  onChange={(e) => setNewTip(e.target.value)}
                  placeholder="建议时长/次数"
                  className="px-3 py-2 rounded-xl bg-black/25 border border-white/15 outline-none"
                />
              </div>
              <input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="简短说明..."
                className="w-full px-3 py-2 rounded-xl bg-black/25 border border-white/15 outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-2">
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value as 'rest' | 'move')}
                    className="px-2.5 py-1.5 rounded-lg bg-black/35 border border-white/15"
                  >
                    <option value="rest">☕ 放松休息</option>
                    <option value="move">💪 运动零食</option>
                  </select>
                  <select
                    value={newDur}
                    onChange={(e) => setNewDur(e.target.value as '5' | 'long')}
                    className="px-2.5 py-1.5 rounded-lg bg-black/35 border border-white/15"
                  >
                    <option value="5">5 分钟短休</option>
                    <option value="long">30 分钟长休</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-500 text-white font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> 添加
                </button>
              </div>
            </form>

            <div className="space-y-1.5">
              {nourish.list.map((item) => {
                const disabled = nourish.off.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs"
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={!disabled}
                        onChange={() => {
                          const nextOff = disabled
                            ? nourish.off.filter((x) => x !== item.id)
                            : [...nourish.off, item.id];
                          onUpdateNourish({ ...nourish, off: nextOff });
                        }}
                        className="accent-emerald-400"
                      />
                      <span className={`truncate ${disabled ? 'line-through opacity-50' : ''}`}>
                        {item.cat === 'move' ? '💪' : '☕'} {item.name} ·{' '}
                        <span className="opacity-70">{item.dur === 'long' ? '长休' : '5分'}</span>
                      </span>
                    </label>
                    {item.custom && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateNourish({ ...nourish, list: nourish.list.filter((x) => x.id !== item.id) })
                        }
                        className="text-rose-300 hover:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
