import unittest
from pathlib import Path
from tools.sequence import local, verify


class SequenceTests(unittest.TestCase):
    def setUp(self):
        self.cfg = dict(daylight='day',look='neutral')
        self.report = dict(policy=self.cfg, backend='WebGL', fallback=[], audio=True, encoded=6,
            post=dict(look='neutral'), quality=dict(passed=True,critical=0,samples=12,frames=6,checked=6,
                checks=dict(hands=24,grips=6,pairs=12)),stage=dict(mode='automatic',plates=12,
                frames=6,lighting='day',solids=1,shots=[dict(frames=6)]))

    def test_two_actors(self):
        verify(self.report,self.cfg,6,2,True)

    def test_no_contact(self):
        self.report['quality']['checks']['grips']=0
        self.assertRaises(ValueError,verify,self.report,self.cfg,6,2,True)

    def test_wrong_length_or_cast(self):
        for count,cast in [(5,2),(6,1)]:
            self.assertRaises(ValueError,verify,self.report,self.cfg,count,cast,True)

    def test_cross_channel(self):
        self.assertRaises(ValueError,local,Path.cwd(),'../other/file.mp4')

    def test_no_fallback(self):
        self.report['fallback'].append('flat')
        self.assertRaises(ValueError,verify,self.report,self.cfg,6,2,False)
