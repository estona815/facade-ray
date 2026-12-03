"""Independent geometric oracle for Facade Ray. All distances are in metres.

Reference: OpenStax, College Physics 2e, 25.2 The Law of Reflection
https://openstax.org/books/college-physics-2e/pages/25-2-the-law-of-reflection
For a flat vertical mirror the reflected eye lies across the facade. In this
unfolded view the light path is straight. A line-line intersection and ray
parameters locate the facade and screen, independently of the app formulas.
"""

import argparse
from collections import Counter
import itertools
import json
from math import asin, cos, degrees, hypot, isclose, radians, sin
from pathlib import Path
import subprocess


def cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def line_hit(origin, direction, x):
    vertical = (0., 1.)
    relative = (x - origin[0], -origin[1])
    t = cross(relative, vertical) / cross(direction, vertical)
    return t, origin[1] + t * direction[1]


def direction_to_edge(distance, vertical_offset):
    return degrees(asin(vertical_offset / hypot(distance, vertical_offset)))


def predict(s):
    angle = radians(s['angle'])
    direction = (cos(angle), sin(angle))
    eye = (-s['distance'], s['eye'])
    pane_t, height = line_hit(eye, direction, 0.)
    screen_in_t, incoming = line_hit(eye, direction, s['screenDistance'])
    screen_out_t, outgoing = line_hit(eye, direction, -s['screenDistance'])
    eps = 1e-10
    low = direction_to_edge(s['distance'], s['paneBottom'] - s['eye'])
    high = direction_to_edge(s['distance'], s['paneTop'] - s['eye'])
    if height < s['paneBottom'] - eps or height > s['paneTop'] + eps:
        status = 'misses_glazing'
    elif (s['screenEnabled'] and screen_in_t >= pane_t
          and -eps <= incoming <= s['screenHeight'] + eps):
        status = 'blocked_incoming'
    elif (s['screenEnabled'] and 0 <= screen_out_t <= pane_t
          and -eps <= outgoing <= s['screenHeight'] + eps):
        status = 'blocked_outgoing'
    else:
        status = 'reaches_eye'
    lower, upper = max(0., low), min(85., high)
    band = None if lower > upper+eps else (lower, upper)
    visible = None if band is None else dict(min=lower, max=upper, minInclusive=True, maxInclusive=True)
    if band and s['screenEnabled']:
        # Looking outward from the mirrored eye, the mirror image of the screen
        # is encountered before the facade. At nonnegative elevations this hit
        # is lower than the incoming one. A ray through the screen's top grazes
        # its opaque edge rather than passing through it.
        graze = direction_to_edge(s['distance']-s['screenDistance'], s['screenHeight']-s['eye'])
        if graze >= upper-eps:
            visible = None
        elif graze >= lower-eps:
            visible = dict(min=max(lower,graze), max=upper, minInclusive=False, maxInclusive=True)
    coverage = 'none' if visible is None else ('all' if visible['minInclusive'] else 'partial')
    return dict(status=status, reflectionHeight=height, incomingHeight=incoming,
                outgoingHeight=outgoing, angleBand=band, visibleBand=visible, visibilityCoverage=coverage)


def valid_cases():
    base = dict(angle=25, distance=8, eye=1.5, paneBottom=5, paneTop=6,
                screenEnabled=False, screenDistance=4, screenHeight=3.5)
    grazing = direction_to_edge(4., 2.)
    cases = [base, {**base, 'angle':30}, {**base, 'screenEnabled':True}]
    for delta in (-1e-6, 0., 1e-6):
        cases.append({**base, 'screenEnabled':True, 'angle':grazing+delta})
    for angle, distance, eye in itertools.product((0, 4, 25, 38, 45, 65, 85), (.5, 2, 8, 30), (.1, 1.5, 5)):
        scene = {**base, 'angle':angle, 'distance':distance, 'eye':eye, 'screenDistance':distance / 2}
        height = predict(scene)['reflectionHeight']
        panes = [(0., 25.), (5., 6.), (0., .1)]
        if 1 <= height < 24:
            panes.extend([(height-1, height), (height, height+1), (height+1e-6, height+1)])
        for bottom, top in panes:
            scene = {**scene, 'paneBottom':bottom, 'paneTop':top}
            cases.append(scene)
            for fraction in (.01, .5, .99):
                screened = {**scene, 'screenEnabled':True, 'screenDistance':distance*fraction}
                expected = predict(screened)
                for key in ('incomingHeight','outgoingHeight'):
                    threshold = expected[key]
                    for h in (0., threshold-1e-6, threshold, threshold+1e-6, 35.):
                        if 0 <= h <= 35:
                            cases.append({**screened, 'screenHeight':h})
    return cases


def verify(project):
    cases = valid_cases()
    invalid_cases = [dict(cases[0], **change) for change in (
        {'screenEnabled':'yes'}, {'angle':-1}, {'angle':85.1}, {'angle':None},
        {'distance':0}, {'eye':0}, {'paneBottom':-1}, {'paneTop':25.1},
        {'paneTop':5}, {'paneTop':4}, {'screenEnabled':True,'screenDistance':0},
        {'screenEnabled':True,'screenDistance':8}, {'screenEnabled':True,'screenDistance':9},
        {'screenEnabled':True,'screenHeight':-1},
    )]
    script = """const fs = require('node:fs');
const model = require(process.argv[1]);
const cases = JSON.parse(fs.readFileSync(0, 'utf8'));
process.stdout.write(JSON.stringify(cases.map(s => model.evaluate(s))));"""
    out = subprocess.run(['node', '-e', script, str(project/'model.js')],
                         input=json.dumps(cases+invalid_cases), text=True,
                         check=True, capture_output=True)
    actual = json.loads(out.stdout)
    assert len(actual) == len(cases)+len(invalid_cases)
    counts = Counter()
    largest_error = 0.
    for scene, result in zip(cases, actual):
        expected = predict(scene)
        assert result['valid'] and result['status']==expected['status'], (scene, result, expected)
        counts[result['status']] += 1
        for key in ('reflectionHeight','incomingHeight','outgoingHeight'):
            if key != 'reflectionHeight' and not scene['screenEnabled']:
                assert result[key] is None
                continue
            error = abs(expected[key]-result[key])
            largest_error = max(largest_error, error)
            assert isclose(result[key], expected[key], rel_tol=1e-12, abs_tol=1e-10), (scene,key,error)
        band = expected['angleBand']
        if band is None:
            assert result['angleBand'] is None
        else:
            assert len(result['angleBand'])==2
            assert all(isclose(a,b,abs_tol=1e-9) for a,b in zip(result['angleBand'],band))
        assert result['visibilityCoverage']==expected['visibilityCoverage'], (scene,result,expected)
        visible = expected['visibleBand']
        if not visible:
            assert result['visibleBand'] is None
        else:
            actual_band=result['visibleBand']
            for key in ('min','max'):
                assert isclose(actual_band[key],visible[key],abs_tol=1e-8), (scene,actual_band,visible)
            for key in ('minInclusive','maxInclusive'):
                assert actual_band[key] is visible[key], (scene,actual_band,visible)
    assert set(counts)=={'reaches_eye','misses_glazing','blocked_incoming','blocked_outgoing'}
    for result in actual[len(cases):]:
        assert result['valid'] is False and result['status']=='invalid' and result['errors']
    assert [x['status'] for x in actual[3:6]] == ['blocked_outgoing','blocked_outgoing','reaches_eye']
    return dict(valid_comparisons=len(cases), invalid_comparisons=len(invalid_cases),
                preset_visible_band=actual[2]['visibleBand'], preset_grazing_probes=[
                    {'angle':s['angle'],'outcome':v['status']} for s,v in zip(cases[3:6],actual[3:6])],
                outcomes=dict(counts), maximum_absolute_height_difference_metres=largest_error)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Check the Facade Ray model against independent ray intersections.')
    parser.add_argument('project', nargs='?', type=Path, help='Directory containing model.js (defaults to the current project).')
    project = parser.parse_args().project
    if project is None:
        project = Path.cwd()
        if not (project/'model.js').is_file():
            project = Path(__file__).resolve().parents[1]/'urbanforge__facade-ray__2026-12-03__v001'
    if not (project/'model.js').is_file():
        parser.error('Choose a project directory containing model.js.')
    print(json.dumps(verify(project.resolve()), indent=2))
