import React from 'react';
import {Composition, Still} from 'remotion';
import {ArticleCover} from './ArticleCover';
import {EffortVideo} from './EffortVideo';
import {FPS, H, TL, W} from './lib';
import {RaccoonJudges} from './judges/RaccoonJudges';
import TLJ from './judges/timeline.json';
import {House1985} from './house1985/House1985';
import TLH from './house1985/timeline.json';
import {SquirrelHeist} from './squirrel/SquirrelHeist';
import TLS from './squirrel/timeline.json';

export const Root: React.FC = () => (
  <>
    <Composition
      id="EffortVideo"
      component={EffortVideo}
      durationInFrames={Math.round(TL.duration * FPS)}
      fps={FPS}
      width={W}
      height={H}
    />
    <Composition id="RaccoonJudges" component={RaccoonJudges} durationInFrames={Math.round(TLJ.duration * TLJ.fps)} fps={TLJ.fps} width={1080} height={1920} />
    <Composition id="House1985" component={House1985} durationInFrames={Math.round(TLH.duration * TLH.fps)} fps={TLH.fps} width={1080} height={1920} />
    <Composition id="SquirrelHeist" component={SquirrelHeist} durationInFrames={Math.round(TLS.duration * TLS.fps)} fps={TLS.fps} width={1080} height={1920} />
    <Still id="ArticleCover" component={ArticleCover} width={2000} height={800} />
  </>
);
