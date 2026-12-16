/**
 * 현재 사용할 시나리오를 불러옵니다.
 * 다른 시나리오로 바꾸려면 demo/ 폴더를 복사해 새 폴더를 만들고 아래 import 경로만 바꾸면 됩니다.
 */
import type {
  AssetsData,
  AudioData,
  CharactersData,
  DialogueData,
  DiaryData,
  DocumentsData,
  EndingData,
  ScenarioSource,
  WebsitesData,
} from '../types/scenario';
import { buildScenario } from '../engine/scenario';
import assets from './assets.json';
import audio from './audio.json';
import characters from './demo/characters.json';
import websites from './demo/websites.json';
import documents from './demo/documents.json';
import diary from './demo/diary.json';
import dialogue from './demo/dialogue.json';
import ending from './demo/ending.json';

export const scenarioSource: ScenarioSource = {
  id: 'demo-haram',
  characters: characters as CharactersData,
  websites: websites as WebsitesData,
  documents: documents as DocumentsData,
  diary: diary as DiaryData,
  dialogue: dialogue as DialogueData,
  ending: ending as EndingData,
  assets: assets as AssetsData,
};

export const audioManifest = audio as AudioData;

export const scenario = buildScenario(scenarioSource);
