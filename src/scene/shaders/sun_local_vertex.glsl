vLocalPosition = transformed;
// The Sun in the mesh's local frame, whose origin is Saturn's center. mat3(modelMatrix) is a
// rotation times a uniform scale s (Planet's on-screen minimum), so its inverse is transpose / s².
mat3 linear = mat3(modelMatrix);
vSunLocal = transpose(linear) * (uSunWorld - modelMatrix[3].xyz) / dot(linear[0], linear[0]);
