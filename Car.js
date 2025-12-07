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
        this.x = 0;
        this.y = 10; // Start at bottom (Positive Z)
        this.heading = -Math.PI / 2; // Face North (-Z)
        this.speed = 0;
        this.steeringAngle = 0;
        this.updateMesh();
    }

    update(dt, throttle, turnInput, obstacles) {
        // Save previous state for collision resolution
        const prevX = this.x;
        const prevY = this.y;
        const prevHeading = this.heading;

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

        // Collision Detection
        if (obstacles && this.checkCollision(obstacles)) {
            // Simple resolution: revert position and stop
            this.x = prevX;
            this.y = prevY;
            this.heading = prevHeading;
            this.speed = 0;
        }

        this.updateMesh();
    }

    getCorners(x, y, width, length, rotation) {
        // Returns 4 corners of the OBB
        // Local corners relative to center
        // Car: Length is along X (local), Width along Z (local)
        // But wait, for the static cars (obstacles), I defined them as:
        // Width along X (local), Length along Z (local).
        // So I need to be careful.

        // Let's standardize inputs to this function:
        // width: dimension along local X
        // length: dimension along local Z

        const cos = Math.cos(rotation);
        const sin = Math.sin(rotation);

        const hw = width / 2;
        const hl = length / 2;

        // Corners in local space:
        // TR: (hw, hl)
        // TL: (-hw, hl)
        // BL: (-hw, -hl)
        // BR: (hw, -hl)

        // Rotate and translate
        const transform = (lx, lz) => {
            return {
                x: x + lx * cos - lz * sin, // Rotation formula: x' = x cos - y sin
                y: y + lx * sin + lz * cos  // y' = x sin + y cos
            };
        };

        return [
            transform(hw, hl),
            transform(-hw, hl),
            transform(-hw, -hl),
            transform(hw, -hl)
        ];
    }

    checkCollision(obstacles) {
        // My Car: Length is along X (local), Width along Z (local).
        // So for getCorners: width = this.length, length = this.width.
        // Rotation = -this.heading (Because heading 0 is +X, but in 2D math rotation 0 is +X. 
        // Wait, in my updateMesh: mesh.rotation.y = -this.heading.
        // My math coordinates: x, y. 
        // x += speed * cos(heading).
        // So heading is standard math angle.
        // So rotation = heading.

        const myCorners = this.getCorners(this.x, this.y, this.length, this.width, this.heading);

        for (const obs of obstacles) {
            // Obstacle: width (local X), length (local Z), rotation.
            // Note: In World.js, I stored: width: carWidth (1.8), length: carLength (4.5).
            // And rotation.
            // But wait, in World.js: `carGeo = new BoxGeometry(carWidth, carHeight, carLength)`.
            // So X=Width, Z=Length.
            // So passing obs.width and obs.length to getCorners is correct.
            // Rotation is obs.rotation.
            // However, Three.js rotation Y is CCW. Math rotation is CCW.
            // So rotation should be correct.
            // But in World.js: `rotation.y = rotation`.
            // And `rotation` was Math.PI/2 or -Math.PI/2.
            // But wait, Three.js Z is "down" on screen usually?
            // In my camera setup: `up.set(0, 0, -1)`.
            // So +Z is UP on screen? No, -Z is UP.
            // Let's stick to X, Z plane.
            // My car x, y maps to scene x, z.
            // So my "y" is scene "z".
            // Math rotation on (x, y) corresponds to rotation around Y axis in (x, z).
            // (x, z) -> (x, y) in math.
            // Rotation +alpha around Y: x' = x cos a + z sin a.
            // Standard 2D rotation: x' = x cos a - y sin a.
            // There is a sign flip potentially.
            // Let's assume standard math works if I am consistent.

            const obsCorners = this.getCorners(obs.x, obs.y, obs.width, obs.length, -obs.rotation);
            // Why negative rotation for obstacle?
            // In World.js: `spotObj.rotation.y = rotation`.
            // In Car.js: `mesh.rotation.y = -this.heading`.
            // So if I use `heading` for car, I should use `-rotation` for obstacle to be in same space?
            // Or `heading` should be `-heading`?
            // Let's look at Car.js updateMesh: `rotation.y = -this.heading`.
            // So `heading` = `-rotation.y`.
            // So for obstacle, `heading` equivalent is `-obs.rotation`.

            if (this.satTest(myCorners, obsCorners)) {
                return true;
            }
        }
        return false;
    }

    satTest(poly1, poly2) {
        const polygons = [poly1, poly2];
        for (const polygon of polygons) {
            for (let i = 0; i < polygon.length; i++) {
                const p1 = polygon[i];
                const p2 = polygon[(i + 1) % polygon.length];

                const normal = { x: -(p2.y - p1.y), y: p2.x - p1.x };

                let min1 = Infinity, max1 = -Infinity;
                for (const p of poly1) {
                    const proj = normal.x * p.x + normal.y * p.y;
                    min1 = Math.min(min1, proj);
                    max1 = Math.max(max1, proj);
                }

                let min2 = Infinity, max2 = -Infinity;
                for (const p of poly2) {
                    const proj = normal.x * p.x + normal.y * p.y;
                    min2 = Math.min(min2, proj);
                    max2 = Math.max(max2, proj);
                }

                if (max1 < min2 || max2 < min1) {
                    return false; // Separated
                }
            }
        }
        return true;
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
