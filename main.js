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
        this.camera.up.set(0, 0, -1); // Set Z as up direction on screen (North)
        this.camera.lookAt(0, 0, 0);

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
            ArrowUp: false, ArrowLeft: false, ArrowDown: false, ArrowRight: false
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
    }

    onKeyUp(event) {
        if (this.keys.hasOwnProperty(event.key)) {
            this.keys[event.key] = false;
        }
    }

    onWindowResize() {
        const aspect = window.innerWidth / window.innerHeight;
        const frustumSize = 20;

        this.camera.left = -frustumSize * aspect / 2;
        this.camera.right = frustumSize * aspect / 2;
        this.camera.top = frustumSize / 2;
        this.camera.bottom = -frustumSize / 2;

        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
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
        }

        this.car.update(dt, forward, turn);

        // Follow camera (optional, but good for larger maps)
        // For now, static top-down view is fine as per request "Top view"
        // But let's make the camera follow the car slightly if needed, or just keep it static for the single parking spot.
        // Let's keep it static centered on the parking spot for now as it's a "single spot" demo.

        this.renderer.render(this.scene, this.camera);
    }
}

new App();
