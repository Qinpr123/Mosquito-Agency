"""Rebuild the night-shift foley with numpy and ffmpeg. No changes to music."""
from pathlib import Path
import numpy as np
import subprocess as sp

base = Path(__file__).resolve().parents[1] / 'assets/audio/sfx'
rng = np.random.default_rng(820)
sr = 44100
tau = 2*np.pi

def clock(sec):
    return np.arange(round(sr*sec))/sr

def place(out, sound, at=0, vol=1):
    start=round(sr*at)
    dest=out[start:start+len(sound)]
    dest += sound[:len(dest)]*vol

def pitch(start,end,tau_s,decay,attack=.001):
    t=clock(decay*7)
    phase=tau*(end*t+(start-end)*tau_s*(1-np.exp(-t/tau_s)))
    return np.sin(phase)*np.exp(-t/decay)*(1-np.exp(-t/attack))

def noise(freq,width,decay,attack=.001):
    t=clock(decay*7)
    spec=np.fft.rfft(rng.standard_normal(len(t)))
    spec*=np.exp(-.5*((np.fft.rfftfreq(len(t),1/sr)-freq)/width)**2)
    n=np.fft.irfft(spec,len(t))
    return n/np.std(n)*np.exp(-t/decay)*(1-np.exp(-t/attack))

def save(name,buf,drive=1.1):
    buf[-220:]*=np.linspace(1,0,220)
    buf=np.tanh(buf*drive)
    buf=buf*.84/max(.01,np.abs(buf).max())
    sp.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-',
            '-b:a','160k',str(base/(name+'.mp3'))],input=buf.astype('<f4').tobytes(),check=True)

def blank(sec):
    return np.zeros(round(sr*sec))

# Compact suppressed pistol. Separate hammer, low gas pulse, slide and spring return.
shot=blank(.38)
place(shot,noise(3900,1500,.004),0,.25)
place(shot,noise(330,240,.047,.002),.004,.52)
place(shot,pitch(235,83,.014,.061),.004,.94)
place(shot,noise(1060,500,.022),.006,.27)
for at, f, level in [(.038,1160,.24),(.085,1790,.21),(.099,2450,.09)]:
    place(shot,noise(f,730,.009),at,level)
    place(shot,pitch(f,f*.94,.009,.016),at,level*.7)
place(shot,shot[:5100].copy(),.135,.06)
save('night_shot',shot,1.8)

# Finger-drummed groove: pitched membrane, short snare/clap, soft offbeat hi-hat.
for name,root in [('kick',62),('back',158),('tom',103),('lift',191)]:
    b=blank(.48)
    place(b,pitch(355,root,.012,.098),0,.91)
    place(b,pitch(390,root*2.03,.018,.057),.002,.39)
    place(b,noise(2600,1200,.007),0,.22)
    if name in ('back','lift'):
        for at in [.001,.01,.021]:
            place(b,noise(1680,970,.029),at,.21)
    if name in ('lift','tom'):
        place(b,noise(7200,2600,.047),.009,.12)
    save('beat_'+name,b,1.45)
hat=blank(.19)
place(hat,noise(6900,2300,.031),0,.3)
place(hat,noise(5200,900,.018),.012,.13)
save('beat_hat',hat)

# A handful of coins colliding and bouncing, then a register chime.
coins=blank(1.09)
for at in sorted(rng.uniform(.006,.56,33)):
    freq=rng.uniform(1260,3200)
    amp=rng.uniform(.055,.19)
    for mul, gain in [(1,1),(1.51,.46),(2.32,.28)]:
        place(coins,pitch(freq*mul,freq*mul,.01,rng.uniform(.018,.071)),at,amp*gain)
    place(coins,noise(4300,1700,.012),at,amp*.77)
    place(coins,noise(730,360,.015),at,amp*.81)
for at,f in [(0,660),(.11,880),(.29,1108),(.52,1318),(.58,1760)]:
    place(coins,pitch(f,f,.01,.133,.003),at,.27)
    place(coins,pitch(2.01*f,2.01*f,.01,.061),at,.085)
save('coin_shower',coins,1.45)

for name,notes in [('tap',[620,875]),('home',[880,660,440]),('depart',[523,784,1046,1318])]:
    b=blank(.18 if name=='tap' else .49)
    for i,f in enumerate(notes):
        pos=i*(.032 if name=='tap' else .066)
        place(b,pitch(f*1.32,f,.009,.032 if name=='tap' else .076),pos,.5)
        place(b,noise(1600,950,.007),pos,.093)
    save('ui_'+name,b)

# New squeeze toy voices. Keep each line, tune formants and overlay a character-specific call.
for name,notes,ratio in [('bear',[278,405,225],1.11),('rabbit',[670,1120,810],1.18),('duck',[483,318,484],1.14)]:
    b=blank(.55)
    for i,f in enumerate(notes):
        t=clock(.151)
        a=np.sin(np.pi*t/.151)**1.4
        phase=tau*np.cumsum(f*(1+.29*np.sin(29*t)+.025*np.sin(112*t)))/sr
        y=np.sin(phase)+.32*np.sin(2*phase)+(.39 if name=='duck' else .11)*np.sin(3*phase)
        place(b,y*a,.133*i,.54)
        place(b,noise(1750,820,.024),.133*i,.043)
    save('plush_'+name,b)
    words=sp.check_output(['ffmpeg','-v','error','-i',str(base/('toy_'+name+'_talk.mp3')),
            '-af',f'highpass=f=180,lowpass=f=5100,rubberband=tempo=1.06:pitch={ratio}:formant=shifted,acompressor=threshold=0.15:ratio=3:attack=6:release=70',
            '-ac','1','-ar',str(sr),'-f','f32le','-'])
    words=np.frombuffer(words,'<f4')
    spoken=np.zeros(len(words)+round(sr*.39))
    place(spoken,words,.015,.73/max(.001,np.max(abs(words))))
    place(spoken,b[:round(sr*.29)],len(words)/sr-.017,.52)
    save('plush_'+name+'_talk',spoken)
