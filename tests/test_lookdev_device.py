"""Exercise live-device policy without requiring Blender in the ordinary test suite."""
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from tools.lookdev.bench import GPU_BACKENDS, configure, discover, measure, select_gpu, verify_gpu


def device(kind, ident, name="Test adapter"):
    return SimpleNamespace(type=kind, id=ident, name=name, use=True)


class Preferences:
    def __init__(self, *accelerators):
        self.live = [device("CPU", "cpu"), *accelerators]
        self.devices = self.live + [device("CUDA", "unplugged")]
        self.compute_device_type = "NONE"

    def get_device_types(self, context):
        return [(backend,) for backend in GPU_BACKENDS]

    def get_devices_for_type(self, backend):
        return [d for d in self.live if d.type in (backend, "CPU")]

    def get_num_gpu_devices(self):
        return sum(d.use and d.type == self.compute_device_type for d in self.live)


class DeviceTests(unittest.TestCase):
    def setUp(self):
        self.scene = SimpleNamespace(render=SimpleNamespace(engine="CYCLES"),
                                     cycles=SimpleNamespace(device="CPU", samples=16))

    def test_strict_selection_on_all_backends(self):
        for backend in GPU_BACKENDS:
            with self.subTest(backend=backend):
                prefs = Preferences(device(backend, "one"), device(backend, "two"))
                chosen = select_gpu(self.scene, prefs, backend, "two")
                self.assertEqual([d.id for d in prefs.devices if d.use], ["two"])
                self.assertEqual(chosen["backend"], backend)
                self.assertEqual(self.scene.cycles.device, "GPU")

    def test_optix_priority_and_unique_name(self):
        prefs = Preferences(device("CUDA", "c"), device("OPTIX", "o"))
        self.assertEqual(select_gpu(self.scene, prefs, selector="ADAPTER")["deviceId"], "o")
        self.assertEqual(select_gpu(self.scene, prefs, "CUDA")["deviceId"], "c")
        duplicate = Preferences(device("HIP", "a"), device("HIP", "b"))
        with self.assertRaisesRegex(RuntimeError, "Ambiguous"):
            select_gpu(self.scene, duplicate, selector="adapter")

    def test_no_gpu_does_not_fall_back_to_cpu_or_stale_devices(self):
        prefs = Preferences()
        self.assertEqual(discover(prefs), ([], {}))
        with self.assertRaisesRegex(RuntimeError, "No matching"):
            select_gpu(self.scene, prefs)
        options = SimpleNamespace(engine="cycles-cpu", no_denoise=True, samples=4)
        self.assertEqual(configure(self.scene, options), 4)
        self.assertEqual(self.scene.cycles.device, "CPU")

    def test_unsupported_backend_and_driver_failure(self):
        prefs = Preferences(device("HIP", "h"))
        prefs.get_device_types = Mock(return_value=[("HIP",)])
        self.assertIn("CUDA", discover(prefs, "CUDA")[1])
        prefs.get_devices_for_type = Mock(side_effect=RuntimeError("driver missing"))
        self.assertEqual(discover(prefs), ([], {"HIP": "driver missing"}))
        with self.assertRaisesRegex(RuntimeError, "driver missing"):
            select_gpu(self.scene, prefs, "HIP")

    def test_fail_closed_if_device_changes_mid_render(self):
        for case in ("mixed", "cpu", "removed"):
            with self.subTest(case=case):
                prefs = Preferences(device("CUDA", "card"))
                chosen = select_gpu(self.scene, prefs)

                def render(write_still):
                    if case == "mixed":
                        prefs.devices[0].use = True
                    elif case == "cpu":
                        self.scene.cycles.device = "CPU"
                    else:
                        prefs.live.clear()
                    return {"FINISHED"}

                with self.assertRaisesRegex(RuntimeError, "lost"):
                    measure(render, 1, 6, lambda: verify_gpu(self.scene, prefs, chosen))

    def test_wall_clock_median_and_cancel(self):
        draw = Mock(return_value={"FINISHED"})
        with patch("tools.lookdev.bench.time.perf_counter", side_effect=[0, 9, 10, 14, 14, 20]):
            result = measure(draw, 3, 5)
        self.assertEqual(result["seconds"], [9, 4, 6])
        self.assertEqual(result["medianSeconds"], 6)
        self.assertFalse(result["meetsTarget"])
        with self.assertRaisesRegex(RuntimeError, "Incomplete"):
            measure(Mock(return_value={"CANCELLED"}), 2, 6)
