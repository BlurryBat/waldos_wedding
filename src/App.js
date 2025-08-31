import React, { useState } from "react";
import { RekognitionClient, CompareFacesCommand } from "@aws-sdk/client-rekognition";

function App() {
    const [accessKey, setAccessKey] = useState("");
    const [secretKey, setSecretKey] = useState("");
    const [referencePhoto, setReferencePhoto] = useState(null);
    const [groupPhotos, setGroupPhotos] = useState([]);
    const [matchedIndices, setMatchedIndices] = useState([]);
    const [loading, setLoading] = useState(false);

    const handleReferenceUpload = (e) => {
        setReferencePhoto(e.target.files[0]);
    };

    const handleGroupUpload = (e) => {
        setGroupPhotos(Array.from(e.target.files));
    };

    const compressImage = (file, maxSize = 5 * 1024 * 1024) => {
        return new Promise((resolve) => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const img = new Image();
            
            img.onload = () => {
                let { width, height } = img;
                let quality = 0.8;
                
                // Reduce dimensions if needed
                const maxDim = 1024;
                if (width > maxDim || height > maxDim) {
                    const ratio = Math.min(maxDim / width, maxDim / height);
                    width *= ratio;
                    height *= ratio;
                }
                
                canvas.width = width;
                canvas.height = height;
                ctx.drawImage(img, 0, 0, width, height);
                
                const compress = () => {
                    canvas.toBlob((blob) => {
                        if (blob.size <= maxSize || quality <= 0.1) {
                            blob.arrayBuffer().then(buffer => resolve(new Uint8Array(buffer)));
                        } else {
                            quality -= 0.1;
                            compress();
                        }
                    }, 'image/jpeg', quality);
                };
                compress();
            };
            
            img.src = URL.createObjectURL(file);
        });
    };

    const checkMatches = async () => {
        if (!accessKey || !secretKey) {
            alert("Please enter AWS credentials");
            return;
        }
        if (!referencePhoto || groupPhotos.length === 0) {
            alert("Please upload reference and group photos");
            return;
        }

        setLoading(true);
        setMatchedIndices([]);

        const client = new RekognitionClient({
            region: "us-east-1",
            credentials: {
                accessKeyId: accessKey,
                secretAccessKey: secretKey,
            },
        });

        const refBytes = await compressImage(referencePhoto);
        const newMatches = [];

        for (let i = 0; i < groupPhotos.length; i++) {
            const groupFile = groupPhotos[i];
            const groupBytes = await compressImage(groupFile);

            try {
                const command = new CompareFacesCommand({
                    SourceImage: { Bytes: refBytes },
                    TargetImage: { Bytes: groupBytes },
                    SimilarityThreshold: 90,
                });

                const response = await client.send(command);
                if (response.FaceMatches && response.FaceMatches.length > 0) {
                    newMatches.push(i);
                }
            } catch (err) {
                console.error("Error comparing faces:", err);
            }
        }

        setMatchedIndices(newMatches);
        setLoading(false);
    };

    return (
        <div className="p-6 max-w-2xl mx-auto">
            <h1 className="text-xl font-bold mb-4">Waldo's Wedding</h1>

            {/* AWS Credentials */}
            <div className="mb-4">
                <input
                    type="text"
                    placeholder="AWS Access Key"
                    value={accessKey}
                    onChange={(e) => setAccessKey(e.target.value)}
                    className="border p-2 w-full mb-2"
                />
                <input
                    type="password"
                    placeholder="AWS Secret Key"
                    value={secretKey}
                    onChange={(e) => setSecretKey(e.target.value)}
                    className="border p-2 w-full"
                />
            </div>

            {/* Reference Photo */}
            <div className="mb-4">
                <p className="font-medium">Upload Reference Photo</p>
                <input type="file" accept="image/*" onChange={handleReferenceUpload} />
                {referencePhoto && (
                    <div style={{ width: '96px', height: '96px', border: '1px solid #ccc', borderRadius: '4px', overflow: 'hidden', marginTop: '8px' }}>
                        <img
                            src={URL.createObjectURL(referencePhoto)}
                            alt="Reference"
                            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                        />
                    </div>
                )}
            </div>

            {/* Group Photos */}
            <div className="mb-4">
                <p className="font-medium">Upload Group Photos</p>
                <input type="file" accept="image/*" multiple onChange={handleGroupUpload} />
                <div className="grid grid-cols-6 gap-2 mt-2">
                    {groupPhotos.map((file, index) => (
                        <div key={index} className="flex flex-col items-center">
                            <div style={{ width: '80px', height: '80px', border: '1px solid #ccc', borderRadius: '4px', overflow: 'hidden' }}>
                                <img
                                    src={URL.createObjectURL(file)}
                                    alt={`Group ${index}`}
                                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                />
                            </div>
                            {!loading && matchedIndices.length > 0 && (
                                <div className="mt-1">
                                    {matchedIndices.includes(index) ? (
                                        <span style={{ backgroundColor: '#10b981', color: 'white', fontSize: '14px', padding: '2px 4px', borderRadius: '50%', width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            ✓
                                        </span>
                                    ) : (
                                        <span style={{ backgroundColor: '#ef4444', color: 'white', fontSize: '14px', padding: '2px 4px', borderRadius: '50%', width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            ✕
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            <button
                onClick={checkMatches}
                className="bg-blue-500 text-white px-4 py-2 rounded"
                disabled={loading}
            >
                {loading ? "Checking..." : "Check Matches"}
            </button>
        </div>
    );
}

export default App;
