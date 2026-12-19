"""Rebuild the four original rooftop cues and foley. Needs numpy and ffmpeg."""
from pathlib import Path
import numpy as np
import subprocess
from math import ceil
audio = Path(__file__).resolve().parents[1]/'assets/audio'
rate = 44100
rng = np.random.default_rng(614)
sin, exp, tau = np.sin, np.exp, 2*np.pi

def time(s):
    return np.arange(round(s*rate))/rate

def mix(dst, start, data):
    i=round(start*rate)
    n=min(len(dst)-i,len(data))
    if n>0: dst[i:i+n]+=data[:n]

def export(name, data, peak=.85):
    data[-min(len(data),900):]*=np.linspace(1,0,min(len(data),900))
    data=data*peak/np.max(np.abs(data))
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(rate),'-ac','1','-i','-',
                    '-b:a','128k',str(audio/(name+'.mp3'))],input=data.astype('<f4').tobytes(),check=True)

def noise(t,length):
    n=rng.normal(size=len(t))
    a=np.convolve(n,np.hanning(length),mode='same')
    return a/a.std()

def hook_latch():
    # Two short brass contacts with a low, damped body resonance.
    y = time(.22)*0
    for delay, f in [(0, 750), (.042, 925)]:
        t = time(.165)
        contact = sum(a*sin(tau*f*r*t)*exp(-t*d) for a,r,d in
                      [(1,1,33), (.39,2.41,43), (.24,3.76,65), (.64,.33,54)])
        mix(y, delay, (1-exp(-1200*t))*contact)
    export('sfx/hook_latch', y, .61)


def foley():
    hook_latch()
    # Alternating strikes on the two cups of a rotary telephone.
    bell=time(1.62)*0
    for start in [0,.67]:
        for i in range(7):
            t=time(.52)
            f=(784 if i%2 else 985)+rng.uniform(-5,5)
            hit=sum(a*sin(tau*f*r*t)*exp(-t*d) for a,r,d in [(1,1,12),(.41,1.51,17),(.35,2.65,23),(.23,3.9,37)])
            mix(bell,start+i*.063,(hit+.3*noise(t,9)*exp(-250*t))*(1-exp(-t*1500)))
    export('sfx/desk_ring',bell,.53)
    # Casting line, spring release and a decelerating ratchet.
    for reverse in [False, True]:
        t=time(.42 if reverse else .56)
        air=(noise(t,24)-noise(t,56))*.09*sin(np.pi*t/t[-1])**2
        air+=.11*sin(tau*(t*1250-810*t*t))*exp(-6*t)
        for i in range(16):
            u=time(.053)
            f=1280-i*30
            click=(noise(u,10)*.45+sin(tau*f*u)+.44*sin(tau*f*2.39*u))*exp(-u*192)
            mix(air,.018+i*.014+.0011*i*i,click*(.65-i*.027))
        if reverse: air=air[::-1].copy()
        u=time(.125)
        mix(air,.29 if reverse else 0, (.8*sin(tau*352*u)+sin(tau*815*u)+noise(u,19))*exp(-u*49))
        export('sfx/reel_in' if reverse else 'sfx/cast_line',air,.84)
    t=time(.32)
    export('sfx/air_shot',(sin(tau*(72*t+9*(1-exp(-46*t))))+.7*noise(t,12))*exp(-22*t)+
           .22*sin(tau*(395*t+12*(1-exp(-64*t))))*exp(-18*t))
    export('sfx/pulse_box',sin(tau*659.25*t)*exp(-11*t)+.6*sin(tau*987.77*t)*exp(-9*t)+sin(tau*123.47*t)*exp(-31*t))
    # Heismark, public domain. Three separate calls, lightly pitched for the cartoon.
    for i,(start,length,speed) in enumerate([(.24,1.38,1.15),(3.57,1.35,1.09),(6.65,1.04,1.13)]):
        source=audio/'sfx/cat-source.oga'
        raw=subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(source),'-ss',str(start),'-t',str(length),
            '-af','highpass=f=240','-ac','1','-ar',str(round(rate/speed)),'-f','f32le','-'])
        export('sfx/mew'+str(i),np.frombuffer(raw,'<f4').copy(),.71)

# Each tuple is (BPM, scored beats). The two beat transitions use the incoming tempo.
sections=[[(80,27.5)],[(86,29)],[(86,22),(92,30.5)],[(90,26),(94,31)]]
chords=[(48,55,59,64,67),(45,52,55,60,64),(41,48,52,57,60),(43,50,53,59,62)]
melodies=[
    [76,79,83,79,74,72,71,67],[69,72,76,79,76,74,72,67],
    [79,81,84,88,86,81,79,76],[71,74,78,81,83,78,76,74]]
def synth(midi, length, voice):
    t=time(length)
    p=tau*440*2**((midi-69)/12)*t
    if voice=='pad':
        sig=(sin(p)+.65*sin(p*1.004)+.35*sin(p*2.001))*(1-exp(-8*t))
    elif voice=='bass':
        sig=(sin(p)+.42*sin(2*p)+.1*sin(3*p))*exp(-2*t)
    else:
        sig=(sin(p+.84*sin(2*p)*exp(-8*t))+.19*sin(3.01*p)*exp(-6*t))*exp(-3.6*t)
    return sig*(1-exp(-300*t))*np.minimum(1,(length-t)*7)

def score(k, parts):
    duration=sum(60*(beats+(2 if i else 0))/bpm for i,(bpm,beats) in enumerate(parts))
    track=time(duration+.32)*0
    start=0
    for section,(tempo,count) in enumerate(parts):
        b=60/tempo
        if section:
            mix(track,start,.11*noise(time(2*b),15)*np.linspace(0,1,len(time(2*b)))**4)
            start+=2*b
        for j in range(ceil(count)):
            pos=start+j*b
            chord=chords[(k+j//4+section)%4]
            step=j%4
            if step==0:
                for n in chord[1:]:
                    mix(track,pos,.053*synth(n,4.2*b,'pad'))
            if step in (0,2):
                mix(track,pos,.43*synth(chord[0]-12+(7 if step==2 else 0),b*1.6,'bass'))
            u=time(.27)
            kick=sin(tau*(52*u+2.3*(1-exp(-38*u))))*exp(-17*u)
            mix(track,pos,(.67 if step%2==0 else .29)*kick)
            if step%2:
                mix(track,pos,.17*(noise(u,9)+sin(tau*192*u))*exp(-20*u))
            for off in [0,.5]:
                hats=np.diff(rng.normal(size=len(u)+1))*exp(-u*(48 if off else 87))
                mix(track,pos+off*b,.047*hats)
            for h in range(2):
                note=chord[1+(2*j+h+k)%4]+12
                mix(track,pos+h*b/2,.12*synth(note,.93*b,'keys'))
            if j%8 not in [3,7] or section:
                n=melodies[k][(j+section*3)%8]+[0,-2,0,2][j//8%4]
                lead=synth(n,1.35*b,'lead')
                mix(track,pos,.265*lead)
                mix(track,pos+.75*b,.067*lead)
        start+=count*b
    track[-rate:]*=np.linspace(1,0,rate)
    export('bgm/stage'+str(k+16),np.tanh(track*1.2))
    print(k+16,round(duration,3))
if __name__=='__main__':
    foley()
    for k,parts in enumerate(sections):score(k,parts)
