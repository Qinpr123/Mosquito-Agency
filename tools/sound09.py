"""Render compact game cues from the archived sources. Requires ffmpeg and numpy."""
from pathlib import Path
import subprocess
import numpy as np

root = Path(__file__).resolve().parents[1]
source = root / 'assets/sources/review09'
dest = root / 'assets/audio/sfx'
sr = 44100

def load(name, filters='anull'):
    path, = source.glob(name+'.mp3')
    raw = subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-af',filters,
        '-ac','1','-ar',str(sr),'-f','f32le','-'])
    return np.frombuffer(raw,dtype='<f4').astype(float)

def mix(length):
    return np.zeros(round(sr*length))

def layer(out, signal, delay, gain, start=0, duration=None, rate=1, fade=.015):
    a = signal[round(sr*start):]
    if duration: a = a[:round(duration*sr)]
    a = np.interp(np.arange(0,len(a),rate),np.arange(len(a)),a)
    dst = out[round(sr*delay):][:len(a)]
    a = a[:len(dst)]
    a *= gain/max(.001,np.max(abs(a)))
    n = min(round(sr*fade),len(a))
    a[-n:] *= np.linspace(1,0,n)
    a[:30] *= np.linspace(0,1,30)
    dst += a

def save(name, data, drive=1.2):
    data = np.tanh(data*drive)
    data *= .83 / max(.001,np.max(abs(data)))
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ac','1','-ar',str(sr),
        '-i','-','-b:a','160k',str(dest/(name+'.mp3'))],input=data.astype('<f4').tobytes(),check=True)

# Keep the acting and natural pitch. Tighten only dead air between the two phrases.
for role, prefix, start, hinge, gap, speed in [
    ('bear','3cb',.31,1.05,.18,1.06),
    ('rabbit','b8f',.24,.99,.19,1.09),
    ('duck','b41',.23,1.05,.26,1.04)]:
    a = load('dreamina-'+prefix+'*','highpass=f=110,acompressor=threshold=0.16:ratio=2:attack=5:release=60')
    a = np.r_[a[round(sr*start):round(sr*hinge)],a[round(sr*(hinge+gap)):]]
    raw = subprocess.check_output(['ffmpeg','-v','error','-f','f32le','-ar',str(sr),'-ac','1','-i','-',
        '-af','atempo='+str(speed),'-f','f32le','-'],input=a.astype('<f4').tobytes())
    spoken=np.frombuffer(raw,'<f4')
    save('voice_'+role,spoken)
    save('voice_'+role+'_short',spoken[:round(sr*(hinge-start)/speed)])

# Two distinct shakes, then loose coins settle back into the bag.
coins = load('bag575')
bag = load('bag338')
drop = load('drop552')
out = mix(1.04)
layer(out,bag,.0,.58,.31,.42,.90)
layer(out,coins,.038,.28,.61,.39,.84)
layer(out,drop,.058,.57,.674,.23,1.24)
layer(out,coins,.27,.39,1.28,.69,1.04,.11)
layer(out,drop,.287,.81,.673,.65,1.12)
layer(out,drop,.359,.42,.674,.48,1.43,.08)
layer(out,drop,.518,.42,.674,.65,1.29,.08)
# Let a few bright overtones ring through the cloth rustle.
for at,hz in [(.13,2350),(.206,3040),(.307,2120),(.389,2960),(.52,3420),(.66,2780)]:
    t=np.arange(round(sr*.255))/sr
    ring=(np.sin(2*np.pi*hz*t)+.38*np.sin(2*np.pi*hz*1.51*t))*np.exp(-23*t)
    layer(out,ring,at,.102)
save('coin_pouch',out,1.7)

# Trim the single shot to the attack. Retain the mechanical click on recovery.
shot = load('shot512','highpass=f=90,equalizer=f=2900:t=q:w=1.3:g=3')
punch = load('shot565','highpass=f=120')
out = mix(.36)
layer(out,shot,0,.87,.84,.31,1.11,.07)
layer(out,punch,.003,.62,.009,.26,1.16,.09)
layer(out,shot,.083,.21,.72,.10,1.21)
save('crisp_shot',out,2.0)

# A soft, bouncing bubble. No high, sustained partials or hard click.
def bubble(hz, end, dur):
    t = np.linspace(0,1,round(sr*dur))
    f = end+(hz-end)*np.exp(-5*t)
    ph = 2*np.pi*np.cumsum(f)/sr
    return (np.sin(ph)+.08*np.sin(2*ph))*np.sin(t*np.pi)**.63*np.exp(-3.25*t)

for name, notes in {
    'pop':[(0,350,835,.092,1),(.052,495,348,.069,.27)],
    'return':[(0,600,940,.115,1),(.084,565,310,.14,.74)],
    'go':[(0,310,642,.112,1),(.084,535,1050,.15,.80)]
}.items():
    out=mix(notes[-1][0]+notes[-1][3])
    for at,hz,end,dur,vol in notes: layer(out,bubble(hz,end,dur),at,vol)
    save('ui_'+name,out,.76)
