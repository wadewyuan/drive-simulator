import * as THREE from 'three';

export class World {
    constructor(scene) {
        this.scene = scene;
        this.createGround();
        this.createParkingLot();
    }

    createGround() {
        const geometry = new THREE.PlaneGeometry(100, 100);
        const material = new THREE.MeshStandardMaterial({
            color: 0x555555,
            roughness: 0.8,
            metalness: 0.2
        });
        const ground = new THREE.Mesh(geometry, material);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        this.scene.add(ground);

        // Grid helper
        const gridHelper = new THREE.GridHelper(100, 100);
        this.scene.add(gridHelper);
    }

    createParkingLot() {
        // We will replace this with a full parking lot generation
        this.obstacles = []; // Array of {x, y, width, length, rotation} or Box2/3

        const spotWidth = 2.5;
        const spotLength = 5.3;
        const roadWidth = 5.0;
        const numSpots = 6; // Spots per row

        const group = new THREE.Group();

        // Helper to create a spot and optionally a car
        const createSpot = (x, z, rotation, isOccupied) => {
            // Draw Spot Lines
            const lineWidth = 0.15;
            const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

            // We draw the "U" shape or just side lines. Let's draw side lines.
            // Local coords: 0,0 is center of spot.
            // Side lines at +/- width/2

            const leftLine = new THREE.Mesh(new THREE.PlaneGeometry(lineWidth, spotLength), lineMat);
            leftLine.rotation.x = -Math.PI / 2;
            leftLine.position.set(-spotWidth / 2, 0.01, 0);

            const rightLine = new THREE.Mesh(new THREE.PlaneGeometry(lineWidth, spotLength), lineMat);
            rightLine.rotation.x = -Math.PI / 2;
            rightLine.position.set(spotWidth / 2, 0.01, 0);

            const backLine = new THREE.Mesh(new THREE.PlaneGeometry(spotWidth, lineWidth), lineMat);
            backLine.rotation.x = -Math.PI / 2;
            backLine.position.set(0, 0.01, spotLength / 2); // Back of spot

            const spotObj = new THREE.Group();
            spotObj.add(leftLine);
            spotObj.add(rightLine);
            spotObj.add(backLine);

            spotObj.position.set(x, 0, z);
            spotObj.rotation.y = rotation;
            group.add(spotObj);

            // Add Car if occupied
            if (isOccupied) {
                const carWidth = 1.8;
                const carLength = 4.5;
                const carHeight = 1.5;

                const carGeo = new THREE.BoxGeometry(carWidth, carHeight, carLength); // Length along Z in local spot space?
                // Wait, our car model is length along X. 
                // But here I am using BoxGeometry(width, height, length).
                // Let's align with the spot. Spot length is along Z in local space (lines are along Z).
                // So car length should be along Z.

                const carMat = new THREE.MeshLambertMaterial({ color: 0xff0000 }); // Red cars
                const carMesh = new THREE.Mesh(carGeo, carMat);
                carMesh.position.set(0, carHeight / 2, 0);

                // Add to spot group so it rotates with it
                spotObj.add(carMesh);

                // Add to obstacles list for collision
                // We need world coordinates for collision.
                // Simple way: store the OBB (Oriented Bounding Box) data.
                // Center (x, z), Size (width, length), Rotation (rotation)
                this.obstacles.push({
                    x: x,
                    y: z,
                    width: carWidth, // Local X
                    length: carLength, // Local Z
                    rotation: rotation // Rotation around Y
                });
            }
        };

        // Left Row (x = -roadWidth/2 - spotLength/2)
        // Facing Right (+X) -> Rotation -PI/2? 
        // If spot length is along Z, and we want it to point towards the road (center).
        // Road is at X=0. Left row is at negative X.
        // Spot front should be at X = -roadWidth/2.
        // Spot back is at X = -roadWidth/2 - spotLength.
        // So spot center is X = -roadWidth/2 - spotLength/2.
        // Spot Z axis should point towards +X? No, usually we park "in".
        // Let's say we reverse in. Back of spot is far from road.
        // So Spot Back is at X = -roadWidth/2 - spotLength.
        // Spot Front is at X = -roadWidth/2.
        // If Spot Z is length, and Back is at +Z/2 (in local).
        // We want +Z/2 to be at X_min.
        // So +Z axis points to -X.
        // Rotation Y = PI/2? 
        // Local Z (0,0,1) -> World (-1,0,0). Yes, PI/2 rotation.

        const leftRowX = -(roadWidth / 2 + spotLength / 2);
        for (let i = 0; i < numSpots; i++) {
            const z = (i - numSpots / 2 + 0.5) * spotWidth * 1.5; // Spread them out a bit
            createSpot(leftRowX, z, Math.PI / 2, true); // All occupied
        }

        // Right Row (x = roadWidth/2 + spotLength/2)
        // Back of spot is at X = roadWidth/2 + spotLength.
        // Front of spot is at X = roadWidth/2.
        // We want Back (+Z/2) to be at X_max.
        // So +Z axis points to +X.
        // Rotation Y = -PI/2.

        const rightRowX = (roadWidth / 2 + spotLength / 2);
        const emptyIndex = 2; // 3rd spot is empty
        for (let i = 0; i < numSpots; i++) {
            const z = (i - numSpots / 2 + 0.5) * spotWidth * 1.5;
            const isOccupied = (i !== emptyIndex);
            createSpot(rightRowX, z, -Math.PI / 2, isOccupied);
        }

        this.scene.add(group);
    }
}
