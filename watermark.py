
import cv2
import numpy as np


def embed_watermark(input_path, output_path, watermark_id):
    """
    Prototype video watermarking using DCT.
    Embeds a small binary watermark into selected video frames.
    """

    cap = cv2.VideoCapture(input_path)

    if not cap.isOpened():
        raise ValueError("Could not open input video")

    fps = cap.get(cv2.CAP_PROP_FPS)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

    fourcc = cv2.VideoWriter_fourcc(*"mp4v")

    writer = cv2.VideoWriter(
        output_path,
        fourcc,
        fps if fps > 0 else 25,
        (width, height)
    )

    # Convert watermark ID into binary
    watermark_bits = ''.join(
        format(byte, '08b') for byte in watermark_id.encode("utf-8")
    )

    frame_number = 0

    while True:
        success, frame = cap.read()

        if not success:
            break

        if frame_number % 10 == 0:
            ycrcb = cv2.cvtColor(frame, cv2.COLOR_BGR2YCrCb)
            y_channel = np.float32(ycrcb[:, :, 0])

            # Process a small 8x8 block
            block = y_channel[0:8, 0:8].copy()

            if block.shape == (8, 8):
                dct_block = cv2.dct(block)

                # Embed one bit by adjusting a frequency coefficient pair
                bit_index = (frame_number // 10) % len(watermark_bits)
                bit = int(watermark_bits[bit_index])

                if bit == 1:
                    dct_block[2, 3] += 15
                else:
                    dct_block[2, 3] -= 15

                y_channel[0:8, 0:8] = cv2.idct(dct_block)

                ycrcb[:, :, 0] = np.clip(
                    y_channel, 0, 255
                ).astype(np.uint8)

                frame = cv2.cvtColor(
                    ycrcb, cv2.COLOR_YCrCb2BGR
                )

        writer.write(frame)
        frame_number += 1

    cap.release()
    writer.release()

    return {
        "message": "Watermark processing completed",
        "watermark_id": watermark_id,
        "frames_processed": frame_number
    }
def extract_watermark(video_path, watermark_id_length=12):
    """
    Experimental watermark extraction.
    Reads the embedded DCT coefficient from selected video frames.
    """

    cap = cv2.VideoCapture(video_path)

    if not cap.isOpened():
        raise ValueError("Could not open video")

    extracted_bits = []
    frame_number = 0

    while True:
        success, frame = cap.read()

        if not success:
            break

        if frame_number % 10 == 0:
            ycrcb = cv2.cvtColor(frame, cv2.COLOR_BGR2YCrCb)
            y_channel = np.float32(ycrcb[:, :, 0])

            block = y_channel[0:8, 0:8].copy()

            if block.shape == (8, 8):
                dct_block = cv2.dct(block)

                bit = "1" if dct_block[2, 3] > 0 else "0"
                extracted_bits.append(bit)

        frame_number += 1

    cap.release()

    required_bits = watermark_id_length * 8

    if len(extracted_bits) < required_bits:
        return {
            "status": "failed",
            "message": "Not enough frames to extract watermark."
        }

    extracted_bits = extracted_bits[:required_bits]

    extracted_text = ""

    for i in range(0, required_bits, 8):
        byte = extracted_bits[i:i + 8]
        extracted_text += chr(int("".join(byte), 2))

    return {
        "status": "success",
        "watermark_id": extracted_text
    }

def analyze_video(original_path, suspicious_path):
    """
    Basic video comparison for the TRACE-X prototype.
    Compares video properties and sampled frames.
    """

    original = cv2.VideoCapture(original_path)
    suspicious = cv2.VideoCapture(suspicious_path)

    if not original.isOpened() or not suspicious.isOpened():
        raise ValueError("Could not open one or both videos")

    def get_details(cap):
        return {
            "width": int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)),
            "height": int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)),
            "fps": round(cap.get(cv2.CAP_PROP_FPS), 2),
            "frames": int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        }

    original_info = get_details(original)
    suspicious_info = get_details(suspicious)

    differences = []

    if original_info["width"] != suspicious_info["width"]:
        differences.append("Video width changed")

    if original_info["height"] != suspicious_info["height"]:
        differences.append("Video height changed")

    if original_info["fps"] != suspicious_info["fps"]:
        differences.append("Frame rate changed")

    if original_info["frames"] != suspicious_info["frames"]:
        differences.append("Frame count changed")

    frame_differences = []
    sample_count = 0

    while sample_count < 10:
        original_pos = int(
            sample_count * original_info["frames"] / 10
        )
        suspicious_pos = int(
            sample_count * suspicious_info["frames"] / 10
        )

        original.set(cv2.CAP_PROP_POS_FRAMES, original_pos)
        suspicious.set(cv2.CAP_PROP_POS_FRAMES, suspicious_pos)

        ok1, frame1 = original.read()
        ok2, frame2 = suspicious.read()

        if not ok1 or not ok2:
            break

        frame1 = cv2.resize(frame1, (128, 128))
        frame2 = cv2.resize(frame2, (128, 128))

        difference = np.mean(
            cv2.absdiff(frame1, frame2)
        )

        frame_differences.append(float(difference))
        sample_count += 1

    original.release()
    suspicious.release()

    average_difference = (
        round(float(np.mean(frame_differences)), 2)
        if frame_differences else None
    )

    return {
        "status": "success",
        "original_video": original_info,
        "suspicious_video": suspicious_info,
        "changes_detected": differences,
        "average_frame_difference": average_difference,
        "samples_compared": sample_count
    }