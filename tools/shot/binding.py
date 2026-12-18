"""Bind the same absolute joint samples to Blender controls and the relief surface."""
import math
import numpy as np


class Binding:
    def __init__(self, scene, shot):
        self.scene = scene
        self.shot = shot
        self.nodes = {}
        self.seen = set()
        self.peak = 0

    def sample(self, row):
        import bpy
        shot, camera = self.shot, row['camera']
        w, h = shot['width'], shot['height']
        vw, vh = shot.get('view', (w, h))
        sx, sy = w / vw * camera['zoom'], h / vh * camera['zoom']
        active = set()
        guides = []

        def control(key, point, radius, angle=0):
            x, y, z = point
            if not all(map(math.isfinite, (x, y, z, radius, angle))):
                raise ValueError(f'Invalid control {key}')
            u = (x - camera['x']) * sx
            v = (camera['y'] - y) * sy
            node = self.nodes.get(key)
            if node is None:
                node = bpy.data.objects.new('/'.join(key), None)
                node.empty_display_type = 'SPHERE'
                node.empty_display_size = .025
                self.scene.collection.objects.link(node)
                self.nodes[key] = node
            node.location = (u/100, v/100, z*sx/100)
            node.rotation_euler.z = -angle
            node.hide_viewport = False
            active.add(key)
            guides.append((u+w/2, v+h/2, z*sx, max(2, radius*sx)))

        for player in row['players']:
            actor, scale = player['actor'], player['scale']
            span = shot['actors'][actor]['span'] * scale
            for name, point in player['points'].items():
                size = 1.7 if name == 'chest' else .53 if '.arm.' in name or '.leg.' in name else .115
                control(('actor', actor, name), point, span * size)
            for gear in player.get('attachments', ()):
                control(('accessory', actor, gear['id']), gear['world'], span*.3, gear['angle'])
            for prop in player['items']:
                obj = shot['objects'][prop['id']]
                radius = obj.get('width', obj.get('radius', 5)*3) * prop['scale'] * scale
                control(('object', prop['id']), prop['world'], radius, prop['tilt'])
        for key in self.seen - active:
            self.nodes[key].hide_viewport = True
        self.seen = active
        self.peak = max(self.peak, len(active))
        return guides


def sculpt(depth, xs, ys, guides):
    """Add compact, smooth joint volumes on the visible silhouette only."""
    weight = np.zeros_like(depth)
    for x, y, z, r in guides:
        i, j = np.searchsorted(xs, [x-r, x+r])
        k, m = np.searchsorted(ys, [y-r, y+r])
        if i == j or k == m:
            continue
        distance = ((xs[i:j]-x)/r)**2 + ((ys[k:m,None]-y)/r)**2
        bump = np.maximum(0, 1-distance)**2 * (.08+.046*math.tanh(z/r))
        patch = weight[k:m, i:j]
        np.maximum(patch, bump, out=patch)
    depth *= 1 + weight
