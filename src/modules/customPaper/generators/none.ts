import { NoneSettings, PatternGenerator, SVGFragment } from '../types';

export const noneDefaultSettings: NoneSettings = {};

export const noneGenerator: PatternGenerator<NoneSettings> = {
  id: 'none',
  label: 'None — Solid Colour',
  defaultSettings: noneDefaultSettings,
  controlsSchema: [],
  generate(): SVGFragment {
    return {
      defs: '',
      elements: '',
    };
  },
};
