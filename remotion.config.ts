import {Config} from '@remotion/cli/config';
import path from 'path';
// @story = src/videos/<VIDEO> (tools/make.sh sets VIDEO; default lightning)
Config.overrideWebpackConfig((c) => {
  const v = process.env.VIDEO || 'lightning';
  return {...c, resolve: {...c.resolve, alias: {...(c.resolve?.alias ?? {}), '@story': path.resolve(process.cwd(), 'src/videos', v)}}};
});
