import * as THREE from 'three';

export class Car {
    constructor(scene) {
        this.scene = scene;

        // Car Dimensions (Approximate sedan)
        this.width = 1.8;
        this.length = 4.5;
        this.wheelbase = 2.7;

        // Physics State
        this.x = 0;
        this.y = 0; // Using 2D coordinates on the ground plane (x, z in 3D)
        this.heading = 0; // Radians
        this.speed = 0;
        this.steeringAngle = 0;

        // Configuration
        this.maxSpeed = 10; // m/s
        this.maxReverseSpeed = 5;
        this.acceleration = 5;
        this.friction = 2;
        this.braking = 10;
        this.maxSteeringAngle = Math.PI / 4; // 45 degrees
        this.steeringSpeed = 2.0; // Radians per second

        this.mesh = this.createMesh();
        this.scene.add(this.mesh);

        this.reset();
    }

    createMesh() {
        const group = new THREE.Group();

        // Body
        const bodyGeo = new THREE.BoxGeometry(this.length, 1.0, this.width);
        const bodyMat = new THREE.MeshLambertMaterial({ color: 0x3366cc });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.5;
        group.add(body);

        // Roof (to indicate direction and top-down visibility)
        const roofGeo = new THREE.BoxGeometry(this.length * 0.6, 0.8, this.width * 0.8);
        const roofMat = new THREE.MeshLambertMaterial({ color: 0x224488 });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.y = 1.0;
        roof.position.x = -0.2; // Shift back slightly
        group.add(roof);

        // Headlights (to indicate front)
        const lightGeo = new THREE.BoxGeometry(0.1, 0.2, 0.4);
        const lightMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });

        const leftLight = new THREE.Mesh(lightGeo, lightMat);
        leftLight.position.set(this.length / 2, 0.5, this.width / 2 - 0.3);
        group.add(leftLight);

        const rightLight = new THREE.Mesh(lightGeo, lightMat);
        rightLight.position.set(this.length / 2, 0.5, -this.width / 2 + 0.3);
        group.add(rightLight);

        return group;
    }

    reset() {
        this.x = -5;
        this.y = 5;
        this.heading = 0;
        this.speed = 0;
        this.steeringAngle = 0;
        this.updateMesh();
    }

    update(dt, throttle, turnInput) {
        // Steering
        if (turnInput !== 0) {
            this.steeringAngle += turnInput * this.steeringSpeed * dt;
        } else {
            // Auto center steering
            if (this.steeringAngle > 0) {
                this.steeringAngle = Math.max(0, this.steeringAngle - this.steeringSpeed * dt);
            } else if (this.steeringAngle < 0) {
                this.steeringAngle = Math.min(0, this.steeringAngle + this.steeringSpeed * dt);
            }
        }

        // Clamp steering
        this.steeringAngle = Math.max(-this.maxSteeringAngle, Math.min(this.maxSteeringAngle, this.steeringAngle));

        // Acceleration / Deceleration
        if (throttle > 0) {
            this.speed += this.acceleration * dt;
        } else if (throttle < 0) {
            this.speed -= this.acceleration * dt;
        } else {
            // Friction
            if (this.speed > 0) {
                this.speed = Math.max(0, this.speed - this.friction * dt);
            } else if (this.speed < 0) {
                this.speed = Math.min(0, this.speed + this.friction * dt);
            }
        }

        // Speed limits
        this.speed = Math.max(-this.maxReverseSpeed, Math.min(this.maxSpeed, this.speed));

        // Kinematic Model
        // x += v * cos(heading)
        // y += v * sin(heading)
        // heading += (v / L) * tan(steering)

        // Only turn if moving (approximation for low speed maneuvering)
        if (Math.abs(this.speed) > 0.1) {
            const angularVelocity = (this.speed / this.wheelbase) * Math.tan(this.steeringAngle);
            this.heading += angularVelocity * dt;
        }

        this.x += this.speed * Math.cos(this.heading) * dt;
        this.y += this.speed * Math.sin(this.heading) * dt;

        this.updateMesh();
    }

    updateMesh() {
        // Three.js uses (x, y, z). We map our 2D (x, y) to (x, z).
        // Our heading 0 is +X. Three.js rotation Y 0 looks down +Z usually, but we need to align.
        // Let's assume standard math coordinates: 0 is +X.
        this.mesh.position.set(this.x, 0, this.y);
        this.mesh.rotation.y = -this.heading; // Negative because Three.js Y rotation is CCW, but screen Y (z) is down? 
        // Actually:
        // Math: 0 = +X, PI/2 = +Y.
        // Three: +X is right, -Z is forward.
        // Let's stick to: x -> x, y -> z.
        // Heading 0 -> +X.
        // Heading PI/2 -> +Z.
        // Three.js rotation.y: 0 is usually aligned with some axis.
        // If we want 0 heading to point +X, and the car model is built along X axis (length along X), then rotation 0 is correct.
        // Increasing heading (CCW) should rotate the mesh CCW around Y.
        // Three.js Y axis points UP. CCW rotation around Y is positive.
        // So mesh.rotation.y = this.heading should be correct if 0 matches.
        // However, in 2D top down (x, y), y is usually "up" on screen (-z in 3D?).
        // Let's just try `this.heading` and flip if needed.
        this.mesh.rotation.y = -this.heading;
    }
}
