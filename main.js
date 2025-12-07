import * as THREE from 'three';
import { Car } from './Car.js';
import { World } from './World.js';

class App {
    constructor() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x333333);

        // Camera setup (Top-down view)
        const aspect = window.innerWidth / window.innerHeight;
        const frustumSize = 20; // Meters visible vertically
        this.camera = new THREE.OrthographicCamera(
            frustumSize * aspect / -2,
            frustumSize * aspect / 2,
            frustumSize / 2,
            frustumSize / -2,
            1,
            1000
        );
        this.camera.position.set(0, 50, 0);
        this.camera.up.set(-1, 0, 0); // Set X as up direction on screen (East) -> Rotated 90 deg
        this.camera.lookAt(0, 0, 0);

        // First Person Camera
        this.fpCamera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.activeCamera = this.camera; // Start with top-down

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        document.body.appendChild(this.renderer.domElement);

        // Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
        dirLight.position.set(10, 20, 10);
        this.scene.add(dirLight);

        // World
        this.world = new World(this.scene);

        // Car
        this.car = new Car(this.scene);

        // Input handling
        this.keys = {
            w: false, a: false, s: false, d: false,
            ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false,
            c: false
        };

        window.addEventListener('keydown', (e) => this.onKeyDown(e));
        window.addEventListener('keyup', (e) => this.onKeyUp(e));
        window.addEventListener('resize', () => this.onWindowResize());

        this.lastTime = performance.now();
        this.animate();
    }

    onKeyDown(event) {
        if (this.keys.hasOwnProperty(event.key)) {
            this.keys[event.key] = true;
        }
        if (event.key.toLowerCase() === 'r') {
            this.car.reset();
        }
        if (event.key.toLowerCase() === 'c') {
            this.toggleCamera();
        }
    }

    onKeyUp(event) {
        if (this.keys.hasOwnProperty(event.key)) {
            this.keys[event.key] = false;
        }
    }

    onWindowResize() {
        const aspect = window.innerWidth / window.innerHeight;
        const frustumSize = 20;

        // Update Orthographic Camera
        this.camera.left = -frustumSize * aspect / 2;
        this.camera.right = frustumSize * aspect / 2;
        this.camera.top = frustumSize / 2;
        this.camera.bottom = -frustumSize / 2;
        this.camera.updateProjectionMatrix();

        // Update Perspective Camera
        this.fpCamera.aspect = aspect;
        this.fpCamera.updateProjectionMatrix();

        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    toggleCamera() {
        this.activeCamera = (this.activeCamera === this.camera) ? this.fpCamera : this.camera;
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        const currentTime = performance.now();
        const dt = (currentTime - this.lastTime) / 1000; // Seconds
        this.lastTime = currentTime;

        // Input processing
        let forward = (this.keys.w || this.keys.ArrowUp) ? 1 : (this.keys.s || this.keys.ArrowDown) ? -1 : 0;
        let turn = (this.keys.a || this.keys.ArrowLeft) ? -1 : (this.keys.d || this.keys.ArrowRight) ? 1 : 0;

        // Gamepad Input
        const gamepads = navigator.getGamepads();
        if (gamepads[0]) {
            const gp = gamepads[0];

            // Steering: Axis 0 (Left Stick X)
            // Deadzone check
            if (Math.abs(gp.axes[0]) > 0.1) {
                turn = gp.axes[0]; // -1 Left, 1 Right.
                // Our car expects: -1 Left, 1 Right.
                // Wait, previously I fixed keyboard: Left Key -> -1.
                // Axis 0 Left is -1. So this maps directly.
            }

            // Acceleration: RT (Button 7) - LT (Button 6)
            const rt = gp.buttons[7] ? gp.buttons[7].value : 0;
            const lt = gp.buttons[6] ? gp.buttons[6].value : 0;

            if (rt > 0.1 || lt > 0.1) {
                forward = rt - lt;
            }

            // Camera Toggle (Button 3 / Y)
            if (gp.buttons[3] && gp.buttons[3].pressed) {
                // Simple debounce
                if (!this.gamepadCameraTogglePressed) {
                    this.toggleCamera();
                    this.gamepadCameraTogglePressed = true;
                }
            } else {
                this.gamepadCameraTogglePressed = false;
            }
        }

        this.car.update(dt, forward, turn, this.world.obstacles);

        // Update FPP Camera Position
        // Position relative to car: slightly behind and above, looking forward
        // Car heading 0 is +X.
        // We want to place camera at car position + offset rotated by heading.

        const carPos = new THREE.Vector3(this.car.x, 1.2, this.car.y); // Eye level
        // Offset: 0.2m forward (driver seat approx)
        // Actually let's put it inside the "head" area.

        // Simple FPP: Just match car position and rotation
        this.fpCamera.position.copy(carPos);

        // Rotation:
        // Car heading is angle from +X axis (counter-clockwise).
        // Three.js camera looking down -Z by default.
        // We need to rotate the camera to match the car's heading.
        // If heading is 0 (East/+X), camera should look +X.
        // Camera Y rotation of -PI/2 makes it look +X.
        // So rotation.y = -PI/2 + heading?
        // Let's verify:
        // Heading 0 -> Look +X. Camera default -Z. Rotate -90deg (-PI/2) around Y -> Look +X. Correct.
        // Heading PI/2 (North/-Z in 2D logic?) -> Look -Z.
        // Wait, my 2D logic: x, y.
        // Car updateMesh: mesh.rotation.y = -this.heading.
        // If heading is positive (CCW), mesh rotates CCW (if Y is up).
        // So we can just copy the car's rotation?
        // The car mesh is aligned such that its "front" is along +X?
        // Car.js: Body is BoxGeometry(length, ...). Length is X dimension usually.
        // Yes, body is created with (length, 1, width). So it's long along X.
        // So car mesh forward is +X.
        // Camera forward is -Z.
        // To align camera forward (+X) with car forward (+X), we need -90 deg rotation around Y.
        // So camera.rotation.y = car.rotation.y - Math.PI/2.

        this.fpCamera.rotation.set(0, -this.car.heading - Math.PI / 2, 0);

        // Update Top-Down Camera to follow car
        // if (this.activeCamera === this.camera) {
        //    this.camera.position.set(this.car.x, 50, this.car.y);
        //    this.camera.lookAt(this.car.x, 0, this.car.y);
        // }

        this.renderer.render(this.scene, this.activeCamera);
    }
}

new App();
