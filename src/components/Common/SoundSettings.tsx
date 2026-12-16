import { useEffect, useState } from 'react';
import { useGame } from '../../app/GameContext';
import type { AudioSettings } from '../../engine/audio';

/** BGM·효과음 볼륨, 음소거, 임시 합성 음악 설정 */
export function SoundSettingsPanel() {
  const { audio } = useGame();
  const [s, setS] = useState<AudioSettings>(audio.getSettings());
  useEffect(() => audio.subscribe(setS), [audio]);
  const bgmFile = audio.hasFile('bgm_main');

  return (
    <div className="sound-settings">
      <label className="sound-settings__row">
        <span>배경음악</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={s.bgmVolume}
          onChange={(e) => audio.setSettings({ bgmVolume: Number(e.target.value) })}
          aria-valuetext={`${Math.round(s.bgmVolume * 100)}%`}
        />
        <output>{Math.round(s.bgmVolume * 100)}</output>
      </label>
      <label className="sound-settings__row">
        <span>효과음</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={s.sfxVolume}
          onChange={(e) => {
            audio.setSettings({ sfxVolume: Number(e.target.value) });
          }}
          onPointerUp={() => {
            audio.unlock();
            audio.playSfx('sfx_click');
          }}
          aria-valuetext={`${Math.round(s.sfxVolume * 100)}%`}
        />
        <output>{Math.round(s.sfxVolume * 100)}</output>
      </label>
      <label className="sound-settings__check">
        <input type="checkbox" checked={s.muted} onChange={(e) => audio.setSettings({ muted: e.target.checked })} />
        <span>모든 소리 끄기</span>
      </label>
      {!bgmFile && (
        <label className="sound-settings__check">
          <input
            type="checkbox"
            checked={s.synthMusic}
            onChange={(e) => {
              audio.unlock();
              audio.setSettings({ synthMusic: e.target.checked });
            }}
          />
          <span>임시 배경음악(합성음) 사용</span>
        </label>
      )}
      <p className="sound-settings__note">소리가 없어도 모든 장면을 화면만으로 즐길 수 있어요.</p>
    </div>
  );
}
