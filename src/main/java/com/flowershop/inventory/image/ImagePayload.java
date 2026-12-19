package com.flowershop.inventory.image;

// The payload only carries an uploaded image's bytes from ImageValidator to a repository insert; nothing compares, hashes
// or prints it, so the array's identity-based equals and hashCode never matter, and a defensive copy would only double
// the memory an upload takes.
@SuppressWarnings("ArrayRecordComponent")
public record ImagePayload(byte[] bytes, String contentType) {
}
