import io
import json
import unittest
from tools.shared.require_private_image import package_endpoint, require_private


class PrivateImageDestinationTests(unittest.TestCase):
    def test_repository_owner_and_encoded_package_path(self):
        self.assertEqual(package_endpoint('ghcr.io/example/game/ready','Example','Organization'),
            'https://api.github.com/orgs/example/packages/container/game%2Fready')
        for image in ['ghcr.io/other/ready','ghcr.io/example/ready:latest','ghcr.io/example/../ready','ghcr.io/example//ready','docker.io/example/ready']:
            with self.subTest(image=image),self.assertRaises(ValueError):package_endpoint(image,'example','User')

    def test_only_private_existing_container_metadata_is_accepted(self):
        def response(value):return lambda request,timeout:io.BytesIO(json.dumps(value).encode())
        for metadata in [{'visibility':'public','package_type':'container'},{'visibility':'internal','package_type':'container'},{'visibility':'private','package_type':'npm'},{}]:
            with self.subTest(metadata=metadata),self.assertRaises(ValueError):
                require_private('ghcr.io/example/ready','example','User','fixture',response(metadata))
        self.assertEqual(require_private('ghcr.io/example/ready','example','User','fixture',response({'visibility':'private','package_type':'container'})),'ghcr.io/example/ready')


if __name__=='__main__':unittest.main()
